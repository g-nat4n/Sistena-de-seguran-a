package com.smartguard.services;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartguard.entities.Camera;
import com.smartguard.repositories.CameraRepository;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * No PC da loja: envia frames JPEG rápidos (binário, em paralelo) para a nuvem.
 */
@Service
@Slf4j
public class CloudGatewayLivePushService {

    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(4);
    private static final long MAX_BYTES = 280 * 1024;
    private static final int LIVE_MAX_WIDTH = 640;
    private static final float LIVE_JPEG_QUALITY = 0.42f;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    private final CameraRepository cameraRepository;
    private final ExecutorService pushPool = Executors.newFixedThreadPool(6, r -> {
        Thread t = new Thread(r, "cloud-live-push");
        t.setDaemon(true);
        return t;
    });

    private final boolean enabled;
    private final String apiBaseUrl;
    private final String deviceKey;
    private final String visionBaseUrl;
    private final AtomicLong cycles = new AtomicLong();
    private final AtomicLong lastSummaryAt = new AtomicLong();

    public CloudGatewayLivePushService(
            CameraRepository cameraRepository,
            @Value("${smartguard.cloud-gateway.enabled:false}") boolean enabled,
            @Value("${smartguard.cloud-gateway.api-base-url:}") String apiBaseUrl,
            @Value("${smartguard.gateway.device-key:}") String deviceKey,
            @Value("${smartguard.vision.base-url:http://127.0.0.1:8090}") String visionBaseUrl
    ) {
        this.cameraRepository = cameraRepository;
        this.enabled = enabled;
        this.apiBaseUrl = apiBaseUrl == null ? "" : apiBaseUrl.trim();
        this.deviceKey = deviceKey == null ? "" : deviceKey.trim();
        this.visionBaseUrl = visionBaseUrl == null ? "http://127.0.0.1:8090" : visionBaseUrl.trim().replaceAll("/$", "");
    }

    @PostConstruct
    void logStartup() {
        if (isConfigured()) {
            log.info("Live push para a nuvem ativo (binário/paralelo) → {}", normalizeBase(apiBaseUrl));
        }
    }

    @PreDestroy
    void shutdown() {
        pushPool.shutdownNow();
    }

    public boolean isConfigured() {
        return enabled && !apiBaseUrl.isBlank() && !deviceKey.isBlank();
    }

    @Scheduled(fixedDelayString = "${smartguard.cloud-gateway.live-interval-ms:120}", initialDelay = 5000)
    public void pushLiveFrames() {
        if (!isConfigured()) {
            return;
        }
        List<Camera> cameras = cameraRepository.findAllByOrderByNameAsc();
        if (cameras.isEmpty()) {
            return;
        }

        List<CompletableFuture<Integer>> futures = new ArrayList<>(cameras.size());
        for (Camera camera : cameras) {
            if (camera.getId() == null) {
                continue;
            }
            futures.add(CompletableFuture.supplyAsync(() -> {
                try {
                    return pushOne(camera) ? 1 : 0;
                } catch (Exception ex) {
                    log.debug("Live frame {} falhou: {}", camera.getIdentifier(), ex.getMessage());
                    return -1;
                }
            }, pushPool));
        }

        int sent = 0;
        int empty = 0;
        int failed = 0;
        for (CompletableFuture<Integer> future : futures) {
            try {
                int r = future.join();
                if (r > 0) {
                    sent++;
                } else if (r == 0) {
                    empty++;
                } else {
                    failed++;
                }
            } catch (Exception ex) {
                failed++;
            }
        }

        long n = cycles.incrementAndGet();
        long now = System.currentTimeMillis();
        if (now - lastSummaryAt.get() >= 30_000L) {
            lastSummaryAt.set(now);
            log.info(
                    "Live push nuvem: enviados={} semFrame={} falhas={} cams={} ciclo={}",
                    sent, empty, failed, cameras.size(), n
            );
        }
    }

    private boolean pushOne(Camera camera) throws Exception {
        byte[] jpeg = fetchLocalSnapshot(camera.getId());
        if (jpeg == null || jpeg.length == 0) {
            return false;
        }
        jpeg = compressForLive(jpeg);
        if (jpeg.length == 0 || jpeg.length > MAX_BYTES) {
            return false;
        }

        // Binário primeiro; se falhar (rede/proxy), cai no JSON live-frame
        if (pushBinary(camera, jpeg)) {
            return true;
        }
        return pushJson(camera, jpeg);
    }

    private boolean pushBinary(Camera camera, byte[] jpeg) {
        try {
            String url = normalizeBase(apiBaseUrl) + "/gateway/cameras/live-frame-bin";
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(HTTP_TIMEOUT)
                    .header("Content-Type", "image/jpeg")
                    .header("X-Device-Key", asciiHeader(deviceKey))
                    .header("X-Camera-Identifier", asciiHeader(camera.getIdentifier()))
                    .header("X-Camera-Name", asciiHeader(camera.getName()))
                    .header("X-Camera-Location", asciiHeader(camera.getLocation()))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(jpeg))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 300) {
                return true;
            }
            log.debug("Live bin {} → HTTP {}", camera.getIdentifier(), response.statusCode());
        } catch (Exception ex) {
            log.debug("Live bin {} falhou: {}", camera.getIdentifier(), ex.getMessage());
        }
        return false;
    }

    private boolean pushJson(Camera camera, byte[] jpeg) {
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("deviceKey", deviceKey);
            body.put("cameraIdentifier", camera.getIdentifier());
            body.put("cameraName", camera.getName());
            body.put("cameraLocation", camera.getLocation());
            body.put("imageBase64", Base64.getEncoder().encodeToString(jpeg));
            body.put("contentType", "image/jpeg");

            String url = normalizeBase(apiBaseUrl) + "/gateway/cameras/live-frame";
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(HTTP_TIMEOUT)
                    .header("Content-Type", "application/json")
                    .header("X-Device-Key", asciiHeader(deviceKey))
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 300) {
                return true;
            }
            log.warn("Live json {} → HTTP {}", camera.getIdentifier(), response.statusCode());
        } catch (Exception ex) {
            log.warn("Live json {} falhou: {}", camera.getIdentifier(), ex.getMessage());
        }
        return false;
    }

    private static String asciiHeader(String value) {
        if (value == null || value.isBlank()) {
            return "-";
        }
        StringBuilder sb = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c >= 32 && c < 127 && c != '\r' && c != '\n') {
                sb.append(c);
            } else {
                sb.append('_');
            }
        }
        return sb.length() == 0 ? "-" : sb.toString();
    }

    private byte[] fetchLocalSnapshot(Long cameraId) {
        try {
            URI uri = URI.create(visionBaseUrl + "/streams/" + cameraId + "/snapshot");
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofMillis(900))
                    .GET()
                    .build();
            HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() == 200 && response.body() != null && response.body().length > 0) {
                return response.body();
            }
        } catch (Exception ignored) {
            // sem frame
        }
        return null;
    }

    /** Reduz largura/qualidade para caber mais FPS na nuvem. */
    private static byte[] compressForLive(byte[] jpeg) {
        if (jpeg == null || jpeg.length == 0) {
            return jpeg;
        }
        // Já leve o suficiente — evita custo de reencode
        if (jpeg.length <= 55_000) {
            return jpeg;
        }
        try {
            BufferedImage src = ImageIO.read(new ByteArrayInputStream(jpeg));
            if (src == null) {
                return jpeg;
            }
            int w = src.getWidth();
            int h = src.getHeight();
            if (w <= 0 || h <= 0) {
                return jpeg;
            }
            int targetW = Math.min(LIVE_MAX_WIDTH, w);
            int targetH = Math.max(1, (int) Math.round(h * (targetW / (double) w)));
            BufferedImage outImg = src;
            if (targetW < w) {
                outImg = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
                Graphics2D g = outImg.createGraphics();
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.drawImage(src, 0, 0, targetW, targetH, null);
                g.dispose();
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream(48_000);
            ImageWriter writer = ImageIO.getImageWritersByFormatName("jpg").next();
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(LIVE_JPEG_QUALITY);
            }
            try (ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
                writer.setOutput(ios);
                writer.write(null, new IIOImage(outImg, null, null), param);
            } finally {
                writer.dispose();
            }
            byte[] compressed = baos.toByteArray();
            return compressed.length > 0 && compressed.length < jpeg.length ? compressed : jpeg;
        } catch (Exception ex) {
            return jpeg;
        }
    }

    private static String normalizeBase(String base) {
        String b = base.trim();
        while (b.endsWith("/")) {
            b = b.substring(0, b.length() - 1);
        }
        if (!b.endsWith("/api") && !b.contains("/api")) {
            b = b + "/api";
        }
        return b;
    }
}

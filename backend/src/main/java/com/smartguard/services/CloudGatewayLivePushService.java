package com.smartguard.services;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartguard.entities.Camera;
import com.smartguard.repositories.CameraRepository;
import jakarta.annotation.PostConstruct;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * No PC da loja: envia frames JPEG rápidos para a nuvem (MJPEG no painel web).
 */
@Service
@Slf4j
public class CloudGatewayLivePushService {

    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(6);
    private static final long MAX_BYTES = 900 * 1024;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    private final CameraRepository cameraRepository;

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
            log.info("Live push para a nuvem ativo → {}", normalizeBase(apiBaseUrl));
        }
    }

    public boolean isConfigured() {
        return enabled && !apiBaseUrl.isBlank() && !deviceKey.isBlank();
    }

    @Scheduled(fixedDelayString = "${smartguard.cloud-gateway.live-interval-ms:200}", initialDelay = 6000)
    public void pushLiveFrames() {
        if (!isConfigured()) {
            return;
        }
        List<Camera> cameras = cameraRepository.findAllByOrderByNameAsc();
        int sent = 0;
        int empty = 0;
        int failed = 0;
        for (Camera camera : cameras) {
            if (camera.getId() == null) {
                continue;
            }
            try {
                if (pushOne(camera)) {
                    sent++;
                } else {
                    empty++;
                }
            } catch (Exception ex) {
                failed++;
                log.debug("Live frame {} falhou: {}", camera.getIdentifier(), ex.getMessage());
            }
        }
        long n = cycles.incrementAndGet();
        long now = System.currentTimeMillis();
        if (now - lastSummaryAt.get() >= 30_000L) {
            lastSummaryAt.set(now);
            log.info("Live push nuvem: enviados={} semFrame={} falhas={} cams={} ciclo={}", sent, empty, failed, cameras.size(), n);
        }
    }

    private boolean pushOne(Camera camera) throws Exception {
        byte[] jpeg = fetchLocalSnapshot(camera.getId());
        if (jpeg == null || jpeg.length == 0 || jpeg.length > MAX_BYTES) {
            return false;
        }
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
                .header("X-Device-Key", deviceKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() >= 300) {
            log.warn("Live frame {} → HTTP {}", camera.getIdentifier(), response.statusCode());
            return false;
        }
        return true;
    }

    private byte[] fetchLocalSnapshot(Long cameraId) {
        try {
            URI uri = URI.create(visionBaseUrl + "/streams/" + cameraId + "/snapshot");
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(2))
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

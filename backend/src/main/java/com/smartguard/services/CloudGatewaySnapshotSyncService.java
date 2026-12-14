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
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * No PC da loja: periodicamente envia JPEG de cada câmera para a nuvem (preview no painel).
 */
@Service
@Slf4j
public class CloudGatewaySnapshotSyncService {

    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(15);
    private static final long MAX_BYTES = 2 * 1024 * 1024;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    private final CameraRepository cameraRepository;

    private final boolean enabled;
    private final String apiBaseUrl;
    private final String deviceKey;
    private final String visionBaseUrl;

    public CloudGatewaySnapshotSyncService(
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
            log.info("Sync de snapshots para a nuvem ativo → {}", normalizeBase(apiBaseUrl));
        }
    }

    public boolean isConfigured() {
        return enabled && !apiBaseUrl.isBlank() && !deviceKey.isBlank();
    }

    private long cycles;
    private long lastSummaryAtMs;

    @Scheduled(fixedDelayString = "${smartguard.cloud-gateway.snapshot-interval-ms:4000}", initialDelay = 4000)
    public void pushAllSnapshots() {
        if (!isConfigured()) {
            return;
        }
        List<Camera> cameras = cameraRepository.findAllByOrderByNameAsc();
        int sent = 0;
        int skippedEmpty = 0;
        int failed = 0;
        for (Camera camera : cameras) {
            if (camera.getId() == null) {
                continue;
            }
            try {
                if (pushOne(camera)) {
                    sent++;
                } else {
                    skippedEmpty++;
                }
            } catch (Exception ex) {
                failed++;
                log.warn("Snapshot câmera {} não enviado: {}", camera.getIdentifier(), ex.getMessage());
            }
        }
        cycles++;
        long now = System.currentTimeMillis();
        if (now - lastSummaryAtMs >= 20_000L) {
            lastSummaryAtMs = now;
            log.info(
                    "Sync snapshots nuvem: enviados={} semFrame={} falhas={} cams={} ciclo={}",
                    sent,
                    skippedEmpty,
                    failed,
                    cameras.size(),
                    cycles
            );
        }
    }

    /** @return true se enviou com sucesso */
    private boolean pushOne(Camera camera) throws Exception {
        byte[] jpeg = fetchLocalSnapshot(camera.getId());
        if (jpeg == null || jpeg.length == 0) {
            return false;
        }
        if (jpeg.length > MAX_BYTES) {
            log.warn("Snapshot {} grande demais ({} bytes) — ignorado", camera.getIdentifier(), jpeg.length);
            return false;
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("deviceKey", deviceKey);
        body.put("cameraIdentifier", camera.getIdentifier());
        body.put("cameraName", camera.getName());
        body.put("cameraLocation", camera.getLocation());
        body.put("imageBase64", Base64.getEncoder().encodeToString(jpeg));
        body.put("contentType", "image/jpeg");

        String url = normalizeBase(apiBaseUrl) + "/gateway/cameras/snapshot";
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(HTTP_TIMEOUT)
                .header("Content-Type", "application/json")
                .header("X-Device-Key", deviceKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() >= 300) {
            log.warn(
                    "Falha ao enviar snapshot {} → HTTP {}: {}",
                    camera.getIdentifier(),
                    response.statusCode(),
                    truncate(response.body())
            );
            return false;
        }
        return true;
    }

    private byte[] fetchLocalSnapshot(Long cameraId) {
        try {
            URI uri = URI.create(visionBaseUrl + "/streams/" + cameraId + "/snapshot");
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(3))
                    .GET()
                    .build();
            HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() == 200 && response.body() != null && response.body().length > 0) {
                return response.body();
            }
        } catch (Exception ex) {
            log.debug("Vision sem snapshot cameraId={}: {}", cameraId, ex.getMessage());
        }
        return null;
    }

    private static String normalizeBase(String base) {
        String b = base.trim();
        while (b.endsWith("/")) {
            b = b.substring(0, b.length() - 1);
        }
        if (!b.endsWith("/api")) {
            // aceita http://host:8080 ou http://host:8080/api
            if (!b.contains("/api")) {
                b = b + "/api";
            }
        }
        return b;
    }

    private static String truncate(String s) {
        if (s == null) {
            return "";
        }
        return s.length() <= 180 ? s : s.substring(0, 180) + "…";
    }
}

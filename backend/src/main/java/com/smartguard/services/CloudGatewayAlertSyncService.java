package com.smartguard.services;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartguard.entities.Alert;
import com.smartguard.entities.AlertEvidence;
import com.smartguard.entities.Camera;
import com.smartguard.repositories.AlertEvidenceRepository;
import com.smartguard.runtime.AppPaths;
import jakarta.annotation.PostConstruct;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * No PC da loja: após criar alerta, envia cópia para a nuvem (se Gateway→Nuvem ativo).
 */
@Service
@Slf4j
public class CloudGatewayAlertSyncService {

    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(20);
    private static final long MAX_BYTES = 10 * 1024 * 1024;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    private final AlertEvidenceRepository alertEvidenceRepository;
    private final AppPaths appPaths;

    private final boolean enabled;
    private final String apiBaseUrl;
    private final String deviceKey;

    public CloudGatewayAlertSyncService(
            AlertEvidenceRepository alertEvidenceRepository,
            AppPaths appPaths,
            @Value("${smartguard.cloud-gateway.enabled:false}") boolean enabled,
            @Value("${smartguard.cloud-gateway.api-base-url:}") String apiBaseUrl,
            @Value("${smartguard.gateway.device-key:}") String deviceKey
    ) {
        this.alertEvidenceRepository = alertEvidenceRepository;
        this.appPaths = appPaths;
        this.enabled = enabled;
        this.apiBaseUrl = apiBaseUrl == null ? "" : apiBaseUrl.trim();
        this.deviceKey = deviceKey == null ? "" : deviceKey.trim();
    }

    @PostConstruct
    void logStartup() {
        if (isConfigured()) {
            log.info("Sync de alertas para a nuvem ativo → {}", normalizeBase(apiBaseUrl));
        }
    }

    public boolean isConfigured() {
        return enabled && !apiBaseUrl.isBlank() && !deviceKey.isBlank();
    }

    @Async
    public void pushAlertAsync(Alert alert, Camera camera) {
        pushAlert(alert, camera);
    }

    public void pushAlert(Alert alert, Camera camera) {
        if (!isConfigured() || alert == null || camera == null) {
            return;
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("deviceKey", deviceKey);
            body.put("cameraIdentifier", camera.getIdentifier());
            body.put("cameraName", camera.getName());
            body.put("cameraLocation", camera.getLocation());
            body.put("alertType", alert.getType().name());
            body.put("priority", alert.getPriority().name());
            body.put("description", alert.getDescription());
            body.put("publicId", alert.getPublicId());
            body.put("simulated", alert.isSimulated());

            List<AlertEvidence> evidences = alertEvidenceRepository.findByAlertId(alert.getId());
            for (AlertEvidence evidence : evidences) {
                attachEvidence(body, evidence);
            }

            String url = normalizeBase(apiBaseUrl) + "/gateway/alerts";
            String json = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(HTTP_TIMEOUT)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                log.info("Alerta {} sincronizado com a nuvem", alert.getPublicId());
            } else {
                log.warn(
                        "Falha ao sincronizar alerta {} com a nuvem: HTTP {} {}",
                        alert.getPublicId(),
                        response.statusCode(),
                        truncate(response.body())
                );
            }
        } catch (Exception ex) {
            log.warn("Falha ao sincronizar alerta {} com a nuvem: {}", alert.getPublicId(), ex.getMessage());
        }
    }

    private void attachEvidence(Map<String, Object> body, AlertEvidence evidence) {
        if (evidence == null || evidence.getMediaUrl() == null) {
            return;
        }
        String mediaUrl = evidence.getMediaUrl().trim();
        boolean video = isVideo(evidence.getMediaType(), mediaUrl);
        Path local = resolveLocalFile(mediaUrl);
        if (local != null && Files.isRegularFile(local)) {
            try {
                long size = Files.size(local);
                if (size > 0 && size <= MAX_BYTES) {
                    String b64 = Base64.getEncoder().encodeToString(Files.readAllBytes(local));
                    if (video) {
                        body.put("evidenceClipBase64", b64);
                        body.put("evidenceClipContentType", contentTypeFor(local.getFileName().toString(), true));
                    } else {
                        body.put("evidenceImageBase64", b64);
                        body.put("evidenceImageContentType", contentTypeFor(local.getFileName().toString(), false));
                    }
                    return;
                }
            } catch (Exception ex) {
                log.debug("Não foi possível ler evidência local {}: {}", local, ex.getMessage());
            }
        }
        // URL pública HTTPS como fallback
        if (mediaUrl.startsWith("https://")) {
            if (video) {
                body.putIfAbsent("evidenceClipUrl", mediaUrl);
            } else {
                body.putIfAbsent("evidenceUrl", mediaUrl);
            }
        }
    }

    private Path resolveLocalFile(String mediaUrl) {
        String filename = filenameFromUrl(mediaUrl);
        if (filename == null) {
            return null;
        }
        Path evidence = appPaths.evidenceDir().resolve(filename).normalize();
        if (evidence.startsWith(appPaths.evidenceDir().normalize()) && Files.isRegularFile(evidence)) {
            return evidence;
        }
        // Vision AI dir comum (cam*_det_*.jpg / clip)
        Path aiEvidence = Path.of(System.getProperty("user.dir"), "ai", "data", "evidence", filename);
        if (Files.isRegularFile(aiEvidence)) {
            return aiEvidence;
        }
        return null;
    }

    private static String filenameFromUrl(String mediaUrl) {
        if (mediaUrl == null || mediaUrl.isBlank()) {
            return null;
        }
        String raw = mediaUrl.trim();
        int q = raw.indexOf('?');
        if (q >= 0) {
            raw = raw.substring(0, q);
        }
        String lower = raw.toLowerCase(Locale.ROOT);
        if (lower.startsWith("http://") || lower.startsWith("https://")) {
            if (!lower.contains("/evidence/") && !lower.contains("/api/evidence/files/")) {
                return null;
            }
        }
        int slash = Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\'));
        String name = slash >= 0 ? raw.substring(slash + 1) : raw;
        if (name.isBlank() || name.contains("..") || name.contains("/") || name.contains("\\")) {
            return null;
        }
        return name;
    }

    private static boolean isVideo(String mediaType, String url) {
        String type = mediaType == null ? "" : mediaType.toLowerCase(Locale.ROOT);
        String lower = url == null ? "" : url.toLowerCase(Locale.ROOT);
        return type.contains("video") || lower.contains(".mp4") || lower.contains(".webm");
    }

    private static String contentTypeFor(String filename, boolean video) {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".webm")) return "video/webm";
        if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
        return video ? "video/mp4" : "image/jpeg";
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

    private static String truncate(String s) {
        if (s == null) return "";
        String t = s.replaceAll("\\s+", " ").trim();
        return t.length() > 160 ? t.substring(0, 160) + "…" : t;
    }
}

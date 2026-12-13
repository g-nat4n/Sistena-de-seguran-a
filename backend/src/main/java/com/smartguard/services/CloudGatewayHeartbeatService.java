package com.smartguard.services;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Gateway da loja → nuvem: POST /gateway/heartbeat com deviceKey (sem WireGuard).
 */
@Service
@Slf4j
public class CloudGatewayHeartbeatService {

    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(8);

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();

    private final boolean enabled;
    private final String apiBaseUrl;
    private final String deviceKey;

    private final AtomicReference<Instant> lastAttemptAt = new AtomicReference<>();
    private final AtomicReference<Instant> lastSuccessAt = new AtomicReference<>();
    private final AtomicReference<String> lastError = new AtomicReference<>();
    private final AtomicReference<Integer> lastHttpStatus = new AtomicReference<>();

    public CloudGatewayHeartbeatService(
            @Value("${smartguard.cloud-gateway.enabled:false}") boolean enabled,
            @Value("${smartguard.cloud-gateway.api-base-url:}") String apiBaseUrl,
            @Value("${smartguard.gateway.device-key:}") String deviceKey
    ) {
        this.enabled = enabled;
        this.apiBaseUrl = apiBaseUrl == null ? "" : apiBaseUrl.trim();
        this.deviceKey = deviceKey == null ? "" : deviceKey.trim();
    }

    @PostConstruct
    void logStartup() {
        if (isConfigured()) {
            log.info("Cloud gateway heartbeat ativo → {}", normalizeBase(apiBaseUrl));
        } else if (enabled) {
            log.warn("Cloud gateway habilitado, mas falta CLOUD_API_BASE_URL ou SMARTGUARD_GATEWAY_DEVICE_KEY");
        }
    }

    public boolean isEnabled() {
        return enabled;
    }

    public boolean isConfigured() {
        return enabled && !apiBaseUrl.isBlank() && !deviceKey.isBlank();
    }

    public Map<String, Object> status() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("enabled", enabled);
        map.put("configured", isConfigured());
        map.put("apiBaseUrl", apiBaseUrl.isBlank() ? null : normalizeBase(apiBaseUrl));
        map.put("deviceKeySet", !deviceKey.isBlank());
        map.put("lastAttemptAt", lastAttemptAt.get());
        map.put("lastSuccessAt", lastSuccessAt.get());
        map.put("lastError", lastError.get());
        map.put("lastHttpStatus", lastHttpStatus.get());
        Instant ok = lastSuccessAt.get();
        boolean recent = ok != null && ok.isAfter(Instant.now().minusSeconds(90));
        map.put("online", recent);
        return map;
    }

    @Scheduled(fixedDelayString = "${smartguard.cloud-gateway.heartbeat-interval-ms:30000}", initialDelay = 8000)
    public void scheduledHeartbeat() {
        if (!isConfigured()) {
            return;
        }
        sendHeartbeat();
    }

    public Map<String, Object> sendHeartbeat() {
        lastAttemptAt.set(Instant.now());
        if (!isConfigured()) {
            String msg = "Configure CLOUD_GATEWAY_ENABLED, CLOUD_API_BASE_URL e SMARTGUARD_GATEWAY_DEVICE_KEY";
            lastError.set(msg);
            Map<String, Object> st = status();
            st.put("ok", false);
            st.put("message", msg);
            return st;
        }

        String url = normalizeBase(apiBaseUrl) + "/gateway/heartbeat";
        try {
            Map<String, String> body = Map.of("deviceKey", deviceKey);
            String json = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(HTTP_TIMEOUT)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            lastHttpStatus.set(response.statusCode());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                lastSuccessAt.set(Instant.now());
                lastError.set(null);
                log.debug("Heartbeat cloud OK ({})", response.statusCode());
                Map<String, Object> st = status();
                st.put("ok", true);
                st.put("message", "Heartbeat enviado");
                return st;
            }
            String msg = "HTTP " + response.statusCode() + ": " + truncate(response.body());
            lastError.set(msg);
            Map<String, Object> st = status();
            st.put("ok", false);
            st.put("message", msg);
            return st;
        } catch (Exception ex) {
            String msg = ex.getClass().getSimpleName() + ": " + (ex.getMessage() == null ? "falha" : ex.getMessage());
            lastError.set(msg);
            lastHttpStatus.set(null);
            log.warn("Heartbeat cloud falhou: {}", msg);
            Map<String, Object> st = status();
            st.put("ok", false);
            st.put("message", msg);
            return st;
        }
    }

    private static String normalizeBase(String base) {
        String b = base.trim();
        while (b.endsWith("/")) {
            b = b.substring(0, b.length() - 1);
        }
        if (!b.endsWith("/api")) {
            // aceita https://host ou https://host/api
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
        String t = s.replaceAll("\\s+", " ").trim();
        return t.length() > 180 ? t.substring(0, 180) + "…" : t;
    }
}

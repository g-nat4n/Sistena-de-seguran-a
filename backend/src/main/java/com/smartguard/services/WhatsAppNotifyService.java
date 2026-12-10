package com.smartguard.services;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Envio WhatsApp via Meta Cloud API (quando token/phone-number-id configurados).
 * Sem credenciais, registra resultado informativo (não falha o fluxo de alerta).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WhatsAppNotifyService {

    public static final String NOTIFY_WHATSAPP_TOKEN = "notify_whatsapp_token";
    public static final String NOTIFY_WHATSAPP_PHONE_NUMBER_ID = "notify_whatsapp_phone_number_id";

    private final AppSettingsService appSettingsService;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    public List<String> sendText(String phoneE164, String message) {
        List<String> results = new ArrayList<>();
        if (phoneE164 == null || phoneE164.isBlank()) {
            results.add("WhatsApp: telefone vazio");
            return results;
        }
        String token = appSettingsService.get(NOTIFY_WHATSAPP_TOKEN, "");
        String phoneNumberId = appSettingsService.get(NOTIFY_WHATSAPP_PHONE_NUMBER_ID, "");
        if (token.isBlank() || phoneNumberId.isBlank()) {
            results.add("WhatsApp desligado (configure token e phone-number-id em app_settings)");
            return results;
        }
        String digits = phoneE164.replaceAll("[^0-9]", "");
        String body = """
                {"messaging_product":"whatsapp","to":"%s","type":"text","text":{"body":%s}}
                """.formatted(digits, toJsonString(message));
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://graph.facebook.com/v19.0/" + phoneNumberId + "/messages"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + token)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                results.add("WhatsApp OK → " + digits);
            } else {
                log.warn("WhatsApp falhou status={} body={}", response.statusCode(), response.body());
                results.add("WhatsApp falhou HTTP " + response.statusCode());
            }
        } catch (Exception ex) {
            log.warn("WhatsApp erro: {}", ex.toString());
            results.add("WhatsApp erro: " + ex.getMessage());
        }
        return results;
    }

    private static String toJsonString(String value) {
        String escaped = value
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "");
        return "\"" + escaped + "\"";
    }
}

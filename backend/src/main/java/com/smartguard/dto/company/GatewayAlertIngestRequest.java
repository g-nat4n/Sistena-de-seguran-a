package com.smartguard.dto.company;

import com.smartguard.entities.enums.AlertPriority;
import com.smartguard.entities.enums.AlertType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Alerta enviado pelo PC da loja (gateway outbound) para a nuvem.
 * Evidências locais devem vir em Base64 para a nuvem re-hospedar (LAN não é alcançável).
 */
public record GatewayAlertIngestRequest(
        @NotBlank @Size(max = 64) String deviceKey,
        @NotBlank @Size(max = 60) String cameraIdentifier,
        @Size(max = 120) String cameraName,
        @Size(max = 120) String cameraLocation,
        @NotNull AlertType alertType,
        @NotNull AlertPriority priority,
        @NotBlank @Size(max = 500) String description,
        @Size(max = 40) String publicId,
        Boolean simulated,
        /** Snapshot JPEG/PNG em Base64 (opcional). */
        String evidenceImageBase64,
        @Size(max = 32) String evidenceImageContentType,
        /** Clip MP4/WebM em Base64 (opcional). */
        String evidenceClipBase64,
        @Size(max = 32) String evidenceClipContentType,
        /** Fallback: URL pública HTTPS (ex. demo). Não use URL LAN. */
        @Size(max = 1000) String evidenceUrl,
        @Size(max = 1000) String evidenceClipUrl
) {
}

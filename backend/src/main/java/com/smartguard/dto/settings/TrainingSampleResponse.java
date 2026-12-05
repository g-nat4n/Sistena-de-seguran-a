package com.smartguard.dto.settings;

import java.time.Instant;

public record TrainingSampleResponse(
        Long id,
        String alertType,
        String alertTypeLabel,
        String label,
        String verdict,
        String mediaUrl,
        Long cameraId,
        String cameraName,
        String notes,
        Instant createdAt
) {
}

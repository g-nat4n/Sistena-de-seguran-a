package com.smartguard.dto.company;

import java.time.Instant;

public record GatewayRemoteAlertItem(
        Long id,
        String type,
        String priority,
        String status,
        String description,
        Instant occurredAt,
        Long cameraId,
        String cameraName
) {
}

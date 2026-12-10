package com.smartguard.dto.company;

import java.time.Instant;

public record CompanyAlertResponse(
        Long id,
        String publicId,
        String type,
        String typeLabel,
        String priority,
        String status,
        String description,
        Instant occurredAt,
        Long cameraId,
        String cameraName,
        Long storeId,
        String storeName,
        Long customerId,
        String evidenceUrl
) {
}

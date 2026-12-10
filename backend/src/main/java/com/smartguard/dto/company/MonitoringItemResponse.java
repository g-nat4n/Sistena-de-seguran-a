package com.smartguard.dto.company;

import java.time.Instant;

public record MonitoringItemResponse(
        String kind,
        Long id,
        String name,
        Long customerId,
        String customerName,
        Long storeId,
        String storeName,
        String status,
        Instant lastSeenAt,
        String previewUrl
) {
}

package com.smartguard.dto.company;

import java.time.Instant;

public record CompanyCameraResponse(
        Long id,
        Long storeId,
        String storeName,
        Long customerId,
        String customerName,
        String name,
        String identifier,
        String location,
        String type,
        String description,
        String status,
        String streamState,
        Instant lastSeenAt,
        String demoMediaUrl,
        String snapshotUrl,
        String hlsUrl,
        boolean online
) {
}

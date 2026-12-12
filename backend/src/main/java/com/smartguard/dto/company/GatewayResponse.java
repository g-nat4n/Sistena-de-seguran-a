package com.smartguard.dto.company;

import java.time.Instant;

public record GatewayResponse(
        Long id,
        Long customerId,
        String customerName,
        Long storeId,
        String storeName,
        String deviceKey,
        String name,
        String gatewayType,
        String status,
        Instant lastSeenAt,
        String notes,
        String snapshotUrl,
        String hlsUrl,
        String apiBaseUrl,
        String viewerBaseUrl,
        String publicHost
) {
}

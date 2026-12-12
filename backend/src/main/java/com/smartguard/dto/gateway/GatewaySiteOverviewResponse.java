package com.smartguard.dto.gateway;

import java.time.Instant;
import java.util.List;

public record GatewaySiteOverviewResponse(
        String deviceKey,
        String gatewayName,
        String status,
        Instant generatedAt,
        String viewerBaseUrl,
        List<SiteCameraItem> cameras,
        List<SiteAlertItem> alerts
) {
    public record SiteCameraItem(
            Long id,
            String name,
            String identifier,
            String status,
            String streamState,
            Instant lastSeenAt,
            boolean online,
            String viewerUrl,
            String whepUrl
    ) {
    }

    public record SiteAlertItem(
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
}

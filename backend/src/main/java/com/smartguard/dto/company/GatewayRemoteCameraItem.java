package com.smartguard.dto.company;

import java.time.Instant;

public record GatewayRemoteCameraItem(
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

package com.smartguard.dto.company;

import java.time.Instant;

public record GatewayHealthResponse(
        Long gatewayId,
        boolean online,
        String status,
        Instant checkedAt,
        String message,
        Integer httpStatus,
        Long latencyMs
) {
}

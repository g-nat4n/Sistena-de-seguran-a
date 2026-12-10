package com.smartguard.dto.company;

import java.time.Instant;

public record SubscriptionResponse(
        Long id,
        Long customerId,
        String customerName,
        Long planId,
        String planName,
        int monthlyPriceCents,
        String status,
        Instant startedAt,
        Instant nextDueAt,
        Instant canceledAt,
        String notes
) {
}

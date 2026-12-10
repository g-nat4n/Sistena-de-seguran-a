package com.smartguard.dto.company;

import java.time.Instant;

public record InvoiceResponse(
        Long id,
        Long subscriptionId,
        Long customerId,
        String customerName,
        int amountCents,
        String status,
        Instant dueAt,
        Instant paidAt,
        String externalRef,
        String provider,
        String notes
) {
}

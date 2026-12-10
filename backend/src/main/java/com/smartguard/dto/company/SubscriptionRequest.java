package com.smartguard.dto.company;

import com.smartguard.entities.enums.SubscriptionStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record SubscriptionRequest(
        @NotNull Long customerId,
        @NotNull Long planId,
        @NotNull SubscriptionStatus status,
        Instant nextDueAt,
        @Size(max = 500) String notes
) {
}

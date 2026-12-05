package com.smartguard.dto.settings;

import com.smartguard.entities.enums.AlertPriority;
import jakarta.validation.constraints.NotNull;

public record DetectionConfigUpdateRequest(
        @NotNull AlertPriority defaultPriority,
        @NotNull Boolean enabled,
        String monitoringArea,
        String notes,
        String paramsJson
) {
}

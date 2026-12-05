package com.smartguard.dto.settings;

import com.smartguard.entities.enums.AlertPriority;
import com.smartguard.entities.enums.AlertType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record BehaviorRuleRequest(
        /** Opcional: se vazio, o backend gera a partir do label. */
        @Size(max = 64) String code,
        @NotBlank @Size(max = 120) String label,
        @NotNull AlertType baseType,
        @NotNull AlertPriority priority,
        @NotNull Boolean enabled,
        Long cameraId,
        String paramsJson,
        @Size(max = 500) String notes
) {
}

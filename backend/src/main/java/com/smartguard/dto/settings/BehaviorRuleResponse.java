package com.smartguard.dto.settings;

import java.time.Instant;

public record BehaviorRuleResponse(
        Long id,
        String code,
        String label,
        String baseType,
        String baseTypeLabel,
        String priority,
        boolean enabled,
        Long cameraId,
        String cameraName,
        String paramsJson,
        String notes,
        Instant updatedAt
) {
}

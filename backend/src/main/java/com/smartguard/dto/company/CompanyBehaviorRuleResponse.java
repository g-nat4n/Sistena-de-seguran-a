package com.smartguard.dto.company;

import java.time.Instant;

public record CompanyBehaviorRuleResponse(
        Long id,
        Long storeId,
        String storeName,
        String code,
        String label,
        String baseType,
        String priority,
        boolean enabled,
        Long cameraId,
        String cameraName,
        String paramsJson,
        String notes,
        Instant updatedAt
) {
}

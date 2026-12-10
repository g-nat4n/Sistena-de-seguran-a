package com.smartguard.dto.company;

public record PlanResponse(
        Long id,
        String code,
        String name,
        int maxCameras,
        int monthlyPriceCents,
        boolean active,
        String notes
) {
}

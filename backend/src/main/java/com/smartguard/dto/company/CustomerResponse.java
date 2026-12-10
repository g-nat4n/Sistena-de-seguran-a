package com.smartguard.dto.company;

public record CustomerResponse(
        Long id,
        String name,
        String document,
        String email,
        String phone,
        boolean active,
        Long planId,
        String planName,
        Integer planMaxCameras,
        Integer storeCount,
        Integer gatewayCount,
        String notes
) {
}

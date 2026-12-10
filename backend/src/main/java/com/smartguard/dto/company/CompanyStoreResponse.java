package com.smartguard.dto.company;

public record CompanyStoreResponse(
        Long id,
        String name,
        String address,
        String phone,
        Long customerId,
        String customerName,
        Long planId,
        String planName,
        Integer maxCameras,
        long cameraCount
) {
}

package com.smartguard.dto.company;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CompanyStoreRequest(
        @NotNull Long customerId,
        @NotBlank @Size(max = 120) String name,
        @Size(max = 255) String address,
        @Size(max = 30) String phone,
        Long planId,
        Integer maxCameras
) {
}

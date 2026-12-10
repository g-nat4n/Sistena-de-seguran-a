package com.smartguard.dto.company;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PlanRequest(
        @NotBlank @Size(max = 40) String code,
        @NotBlank @Size(max = 120) String name,
        @NotNull @Min(1) Integer maxCameras,
        @NotNull @Min(0) Integer monthlyPriceCents,
        @NotNull Boolean active,
        @Size(max = 500) String notes
) {
}

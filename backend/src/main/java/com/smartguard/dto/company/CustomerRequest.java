package com.smartguard.dto.company;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CustomerRequest(
        @NotBlank @Size(max = 160) String name,
        @Size(max = 40) String document,
        @Size(max = 160) String email,
        @Size(max = 40) String phone,
        Long planId,
        Boolean active,
        @Size(max = 500) String notes
) {
}

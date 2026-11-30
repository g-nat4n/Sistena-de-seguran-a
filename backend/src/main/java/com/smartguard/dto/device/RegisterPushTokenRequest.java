package com.smartguard.dto.device;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterPushTokenRequest(
        @NotBlank @Size(max = 512) String token,
        @Size(max = 30) String platform
) {
}

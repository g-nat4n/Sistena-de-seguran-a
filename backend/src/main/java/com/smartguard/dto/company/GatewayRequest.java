package com.smartguard.dto.company;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record GatewayRequest(
        @NotNull Long customerId,
        Long storeId,
        @NotBlank @Size(max = 120) String name,
        @Size(max = 30) String gatewayType,
        @Size(max = 500) String apiBaseUrl,
        @Size(max = 500) String viewerBaseUrl,
        @Size(max = 255) String publicHost,
        @Size(max = 64) String deviceKey,
        @Size(max = 500) String notes
) {
}

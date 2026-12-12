package com.smartguard.dto.company;

import jakarta.validation.constraints.Size;

public record GatewayConnectionRequest(
        @Size(max = 30) String gatewayType,
        @Size(max = 500) String apiBaseUrl,
        @Size(max = 500) String viewerBaseUrl,
        @Size(max = 255) String publicHost,
        @Size(max = 500) String notes
) {
}

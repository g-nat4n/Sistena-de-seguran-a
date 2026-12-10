package com.smartguard.dto.company;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GatewayHeartbeatRequest(
        @NotBlank @Size(max = 64) String deviceKey,
        @Size(max = 500) String snapshotUrl,
        @Size(max = 500) String hlsUrl
) {
}

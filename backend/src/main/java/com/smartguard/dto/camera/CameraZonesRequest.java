package com.smartguard.dto.camera;

import jakarta.validation.constraints.NotBlank;

public record CameraZonesRequest(
        @NotBlank String zonesJson
) {
}

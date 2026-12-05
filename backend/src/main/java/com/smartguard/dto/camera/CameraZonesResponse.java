package com.smartguard.dto.camera;

import java.time.Instant;

public record CameraZonesResponse(
        Long cameraId,
        String zonesJson,
        Instant updatedAt
) {
}

package com.smartguard.dto.company;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Snapshot JPEG da câmera da loja → nuvem (preview no painel). */
public record GatewayCameraSnapshotRequest(
        @NotBlank @Size(max = 64) String deviceKey,
        @NotBlank @Size(max = 60) String cameraIdentifier,
        @Size(max = 120) String cameraName,
        @Size(max = 120) String cameraLocation,
        @NotBlank String imageBase64,
        @Size(max = 80) String contentType
) {
}

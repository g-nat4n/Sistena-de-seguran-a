package com.smartguard.services;

import com.smartguard.dto.company.GatewayCameraSnapshotRequest;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.Store;
import com.smartguard.entities.enums.CameraStatus;
import com.smartguard.entities.enums.CameraType;
import com.smartguard.entities.enums.GatewayStatus;
import com.smartguard.entities.enums.StreamState;
import com.smartguard.exceptions.BusinessException;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.GatewayRepository;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class GatewayLiveFrameIngestService {

    private static final int MAX_BYTES = 2 * 1024 * 1024;

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final LiveFrameHub liveFrameHub;

    @Transactional
    public Map<String, Object> ingest(GatewayCameraSnapshotRequest request) {
        Gateway gateway = gatewayRepository.findByDeviceKey(request.deviceKey().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado para esta deviceKey"));
        Store store = gateway.getStore();
        if (store == null) {
            throw new BusinessException("Gateway sem loja vinculada — cadastre a loja no painel.");
        }

        byte[] jpeg = decode(request.imageBase64());
        if (jpeg.length == 0 || jpeg.length > MAX_BYTES) {
            throw new BusinessException("Frame inválido ou grande demais");
        }

        gateway.setStatus(GatewayStatus.ONLINE);
        gateway.setLastSeenAt(Instant.now());
        gatewayRepository.save(gateway);

        Camera camera = resolveOrCreate(store, request);
        camera.setStatus(CameraStatus.ONLINE);
        camera.setStreamState(StreamState.CONNECTED);
        camera.setLastSeenAt(Instant.now());
        Camera saved = cameraRepository.save(camera);

        liveFrameHub.publish(saved.getId(), saved.getIdentifier(), gateway.getId(), jpeg);

        return Map.of(
                "ok", true,
                "cameraId", saved.getId(),
                "cameraIdentifier", saved.getIdentifier(),
                "bytes", jpeg.length
        );
    }

    private Camera resolveOrCreate(Store store, GatewayCameraSnapshotRequest request) {
        String identifier = request.cameraIdentifier().trim();
        return cameraRepository.findByIdentifier(identifier)
                .map(existing -> {
                    if (existing.getStore() == null || !store.getId().equals(existing.getStore().getId())) {
                        throw new BusinessException(
                                "Câmera " + identifier + " já existe em outra loja. Use um identificador único."
                        );
                    }
                    return existing;
                })
                .orElseGet(() -> Camera.builder()
                        .name(blank(request.cameraName()) != null ? request.cameraName().trim() : identifier)
                        .identifier(identifier)
                        .location(blank(request.cameraLocation()) != null ? request.cameraLocation().trim() : "Loja")
                        .type(CameraType.BULLET)
                        .status(CameraStatus.ONLINE)
                        .streamState(StreamState.CONNECTED)
                        .lastSeenAt(Instant.now())
                        .store(store)
                        .description("Criada automaticamente via live do gateway")
                        .build());
    }

    private static byte[] decode(String base64) {
        String raw = base64 == null ? "" : base64.trim();
        int comma = raw.indexOf(',');
        if (raw.startsWith("data:") && comma > 0) {
            raw = raw.substring(comma + 1);
        }
        return Base64.getDecoder().decode(raw);
    }

    private static String blank(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}

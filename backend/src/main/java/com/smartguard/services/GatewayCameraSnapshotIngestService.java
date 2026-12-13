package com.smartguard.services;

import com.smartguard.dto.company.CompanyCameraResponse;
import com.smartguard.dto.company.GatewayCameraSnapshotRequest;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Customer;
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
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Recebe JPEG do PC da loja (deviceKey) e grava snapshotUrl público para o painel.
 */
@Service
@RequiredArgsConstructor
public class GatewayCameraSnapshotIngestService {

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final EvidenceStorageService evidenceStorageService;

    @Transactional
    public CompanyCameraResponse ingest(GatewayCameraSnapshotRequest request) {
        Gateway gateway = gatewayRepository.findByDeviceKey(request.deviceKey().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado para esta deviceKey"));

        Store store = gateway.getStore();
        if (store == null) {
            throw new BusinessException("Gateway sem loja vinculada — cadastre a loja no painel.");
        }

        gateway.setStatus(GatewayStatus.ONLINE);
        gateway.setLastSeenAt(Instant.now());
        gatewayRepository.save(gateway);

        String storedUrl = evidenceStorageService
                .storeBase64(
                        request.imageBase64(),
                        request.contentType() == null || request.contentType().isBlank()
                                ? "image/jpeg"
                                : request.contentType().trim(),
                        ".jpg")
                .url();

        Camera camera = resolveOrCreate(store, request);
        String previous = camera.getSnapshotUrl();
        camera.setSnapshotUrl(storedUrl);
        camera.setStatus(CameraStatus.ONLINE);
        camera.setStreamState(StreamState.CONNECTED);
        camera.setLastSeenAt(Instant.now());
        Camera saved = cameraRepository.save(camera);

        if (previous != null && !previous.equals(storedUrl)) {
            evidenceStorageService.deleteIfPresent(previous);
        }

        return toResponse(saved, store);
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
                    if (request.cameraName() != null && !request.cameraName().isBlank()) {
                        existing.setName(request.cameraName().trim());
                    }
                    if (request.cameraLocation() != null && !request.cameraLocation().isBlank()) {
                        existing.setLocation(request.cameraLocation().trim());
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
                        .description("Criada automaticamente via snapshot do gateway")
                        .build());
    }

    private CompanyCameraResponse toResponse(Camera camera, Store store) {
        Customer customer = store.getCustomer();
        return new CompanyCameraResponse(
                camera.getId(),
                store.getId(),
                store.getName(),
                customer == null ? null : customer.getId(),
                customer == null ? null : customer.getName(),
                camera.getName(),
                camera.getIdentifier(),
                camera.getLocation(),
                camera.getType().name(),
                camera.getDescription(),
                camera.getStatus().name(),
                camera.getStreamState() == null ? StreamState.IDLE.name() : camera.getStreamState().name(),
                camera.getLastSeenAt(),
                camera.getDemoMediaUrl(),
                camera.getSnapshotUrl(),
                null,
                true
        );
    }

    private static String blank(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}

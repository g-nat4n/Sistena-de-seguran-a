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
import java.util.Base64;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Snapshot da loja: alimenta o hub ao vivo em memória.
 * Não grava JPEG de preview em disco (só evidências de alerta fazem isso).
 * Status no banco é tocado no máximo a cada {@link #STATUS_TOUCH_MS}.
 */
@Service
@RequiredArgsConstructor
public class GatewayCameraSnapshotIngestService {

    private static final long STATUS_TOUCH_MS = 30_000L;

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final LiveFrameHub liveFrameHub;

    private final ConcurrentHashMap<Long, AtomicLong> lastStatusTouch = new ConcurrentHashMap<>();

    @Transactional
    public CompanyCameraResponse ingest(GatewayCameraSnapshotRequest request) {
        Gateway gateway = gatewayRepository.findByDeviceKey(request.deviceKey().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado para esta deviceKey"));

        Store store = gateway.getStore();
        if (store == null) {
            throw new BusinessException("Gateway sem loja vinculada — cadastre a loja no painel.");
        }

        byte[] jpeg = decode(request.imageBase64());
        if (jpeg.length == 0) {
            throw new BusinessException("Frame inválido");
        }

        Camera camera = resolveOrCreate(store, request);

        // Preview ao vivo = memória. Disco só para alertas.
        liveFrameHub.publish(camera.getId(), camera.getIdentifier(), gateway.getId(), jpeg);

        long now = System.currentTimeMillis();
        AtomicLong last = lastStatusTouch.computeIfAbsent(camera.getId(), id -> new AtomicLong(0));
        if (now - last.get() >= STATUS_TOUCH_MS) {
            last.set(now);
            gateway.setStatus(GatewayStatus.ONLINE);
            gateway.setLastSeenAt(Instant.now());
            gatewayRepository.save(gateway);

            camera.setStatus(CameraStatus.ONLINE);
            camera.setStreamState(StreamState.CONNECTED);
            camera.setLastSeenAt(Instant.now());
            // não grava snapshotUrl em disco
            camera = cameraRepository.save(camera);
        }

        return toResponse(camera, store);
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
                .orElseGet(() -> cameraRepository.save(Camera.builder()
                        .name(blank(request.cameraName()) != null ? request.cameraName().trim() : identifier)
                        .identifier(identifier)
                        .location(blank(request.cameraLocation()) != null ? request.cameraLocation().trim() : "Loja")
                        .type(CameraType.BULLET)
                        .status(CameraStatus.ONLINE)
                        .streamState(StreamState.CONNECTED)
                        .lastSeenAt(Instant.now())
                        .store(store)
                        .description("Criada automaticamente via snapshot do gateway")
                        .build()));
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

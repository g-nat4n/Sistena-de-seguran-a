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
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Ingestão de frames ao vivo: caminho quente só em memória.
 * Status no banco é atualizado no máximo a cada {@link #STATUS_TOUCH_MS}.
 */
@Service
@RequiredArgsConstructor
public class GatewayLiveFrameIngestService {

    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final long STATUS_TOUCH_MS = 12_000L;

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final LiveFrameHub liveFrameHub;
    private final TransactionTemplate transactionTemplate;

    private final ConcurrentHashMap<String, ResolvedCamera> cameraByKey = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<Long, AtomicLong> lastStatusTouch = new ConcurrentHashMap<>();

    public Map<String, Object> ingest(GatewayCameraSnapshotRequest request) {
        byte[] jpeg = decode(request.imageBase64());
        return ingestBytes(
                request.deviceKey(),
                request.cameraIdentifier(),
                request.cameraName(),
                request.cameraLocation(),
                jpeg
        );
    }

    public Map<String, Object> ingestBytes(
            String deviceKeyRaw,
            String cameraIdentifierRaw,
            String cameraName,
            String cameraLocation,
            byte[] jpeg
    ) {
        if (deviceKeyRaw == null || deviceKeyRaw.isBlank()
                || cameraIdentifierRaw == null || cameraIdentifierRaw.isBlank()) {
            throw new BusinessException("deviceKey e cameraIdentifier são obrigatórios");
        }
        if (jpeg == null || jpeg.length == 0 || jpeg.length > MAX_BYTES) {
            throw new BusinessException("Frame inválido ou grande demais");
        }

        String deviceKey = deviceKeyRaw.trim();
        String identifier = cameraIdentifierRaw.trim();
        String cacheKey = deviceKey + "|" + identifier;

        ResolvedCamera resolved = cameraByKey.get(cacheKey);
        if (resolved == null) {
            resolved = transactionTemplate.execute(status ->
                    resolveAndCache(deviceKey, identifier, cameraName, cameraLocation));
            if (resolved == null) {
                throw new BusinessException("Falha ao resolver câmera do live-frame");
            }
        }

        liveFrameHub.publish(resolved.cameraId(), identifier, resolved.gatewayId(), jpeg);
        maybeTouchStatus(resolved);

        return Map.of(
                "ok", true,
                "cameraId", resolved.cameraId(),
                "cameraIdentifier", identifier,
                "bytes", jpeg.length
        );
    }

    private void maybeTouchStatus(ResolvedCamera resolved) {
        long now = System.currentTimeMillis();
        AtomicLong last = lastStatusTouch.computeIfAbsent(resolved.cameraId(), id -> new AtomicLong(0));
        long prev = last.get();
        if (now - prev < STATUS_TOUCH_MS) {
            return;
        }
        if (!last.compareAndSet(prev, now)) {
            return;
        }
        transactionTemplate.executeWithoutResult(status -> {
            gatewayRepository.findById(resolved.gatewayId()).ifPresent(gateway -> {
                gateway.setStatus(GatewayStatus.ONLINE);
                gateway.setLastSeenAt(Instant.now());
                gatewayRepository.save(gateway);
            });
            cameraRepository.findById(resolved.cameraId()).ifPresent(camera -> {
                camera.setStatus(CameraStatus.ONLINE);
                camera.setStreamState(StreamState.CONNECTED);
                camera.setLastSeenAt(Instant.now());
                cameraRepository.save(camera);
            });
        });
    }

    private ResolvedCamera resolveAndCache(
            String deviceKey,
            String identifier,
            String cameraName,
            String cameraLocation
    ) {
        Gateway gateway = gatewayRepository.findByDeviceKey(deviceKey)
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado para esta deviceKey"));
        Store store = gateway.getStore();
        if (store == null) {
            throw new BusinessException("Gateway sem loja vinculada — cadastre a loja no painel.");
        }

        Camera camera = cameraRepository.findByIdentifier(identifier)
                .map(existing -> {
                    if (existing.getStore() == null || !store.getId().equals(existing.getStore().getId())) {
                        throw new BusinessException(
                                "Câmera " + identifier + " já existe em outra loja. Use um identificador único."
                        );
                    }
                    return existing;
                })
                .orElseGet(() -> cameraRepository.save(Camera.builder()
                        .name(blank(cameraName) != null ? cameraName.trim() : identifier)
                        .identifier(identifier)
                        .location(blank(cameraLocation) != null ? cameraLocation.trim() : "Loja")
                        .type(CameraType.BULLET)
                        .status(CameraStatus.ONLINE)
                        .streamState(StreamState.CONNECTED)
                        .lastSeenAt(Instant.now())
                        .store(store)
                        .description("Criada automaticamente via live do gateway")
                        .build()));

        ResolvedCamera resolved = new ResolvedCamera(camera.getId(), gateway.getId());
        cameraByKey.put(deviceKey + "|" + identifier, resolved);
        lastStatusTouch.put(camera.getId(), new AtomicLong(0));
        return resolved;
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

    private record ResolvedCamera(Long cameraId, Long gatewayId) {
    }
}

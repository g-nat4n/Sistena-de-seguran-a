package com.smartguard.services;

import com.smartguard.dto.company.GatewayCameraSnapshotRequest;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.Store;
import com.smartguard.entities.enums.CameraStatus;
import com.smartguard.entities.enums.CameraType;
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
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Frames ao vivo: só memória ({@link LiveFrameHub}).
 * Não grava JPEG no disco nem atualiza status a cada frame — heartbeat/alertas cuidam do banco.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GatewayLiveFrameIngestService {

    private static final int MAX_BYTES = 900 * 1024;

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final LiveFrameHub liveFrameHub;
    private final TransactionTemplate transactionTemplate;

    private final ConcurrentHashMap<String, ResolvedCamera> cameraByKey = new ConcurrentHashMap<>();
    private final AtomicLong received = new AtomicLong();

    public Map<String, Object> ingest(GatewayCameraSnapshotRequest request) {
        return ingestBytes(
                request.deviceKey(),
                request.cameraIdentifier(),
                request.cameraName(),
                request.cameraLocation(),
                decode(request.imageBase64())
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

        // Só memória — sem save de frame/status
        liveFrameHub.publish(resolved.cameraId(), identifier, resolved.gatewayId(), jpeg);

        long n = received.incrementAndGet();
        if (n == 1 || n % 200 == 0) {
            log.info("Live-frame em memória: total={} cameraId={} bytes={}", n, resolved.cameraId(), jpeg.length);
        }

        return Map.of(
                "ok", true,
                "cameraId", resolved.cameraId(),
                "cameraIdentifier", identifier,
                "bytes", jpeg.length
        );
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

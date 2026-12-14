package com.smartguard.services;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Frames ao vivo em memória (loja → nuvem → painel), sem gravar no disco. */
@Component
public class LiveFrameHub {

    public record Frame(byte[] jpeg, Instant at, String cameraIdentifier, Long gatewayId) {
    }

    private final Map<Long, Frame> byCameraId = new ConcurrentHashMap<>();
    private final Map<String, Long> identifierToCameraId = new ConcurrentHashMap<>();

    public void publish(Long cameraId, String cameraIdentifier, Long gatewayId, byte[] jpeg) {
        if (cameraId == null || jpeg == null || jpeg.length == 0) {
            return;
        }
        byCameraId.put(cameraId, new Frame(jpeg, Instant.now(), cameraIdentifier, gatewayId));
        if (cameraIdentifier != null && !cameraIdentifier.isBlank()) {
            identifierToCameraId.put(cameraIdentifier.trim(), cameraId);
        }
    }

    public Frame get(Long cameraId) {
        return cameraId == null ? null : byCameraId.get(cameraId);
    }

    public boolean isFresh(Long cameraId, long maxAgeMs) {
        Frame frame = get(cameraId);
        if (frame == null) {
            return false;
        }
        return frame.at().isAfter(Instant.now().minusMillis(maxAgeMs));
    }
}

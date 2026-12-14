package com.smartguard.services;

import com.smartguard.entities.Camera;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.CameraRepository;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@Service
@RequiredArgsConstructor
public class CompanyLiveStreamService {

    private static final String BOUNDARY = "smartguardframe";
    private static final long MAX_IDLE_MS = 25_000L;

    private final CameraRepository cameraRepository;
    private final CompanyOpsService companyOpsService;
    private final LiveFrameHub liveFrameHub;

    @Transactional(readOnly = true)
    public Map<String, Object> liveStatus(Long cameraId) {
        Camera camera = requireCamera(cameraId);
        LiveFrameHub.Frame frame = liveFrameHub.get(camera.getId());
        boolean fresh = liveFrameHub.isFresh(camera.getId(), 3000);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("cameraId", camera.getId());
        map.put("live", fresh);
        map.put("lastFrameAt", frame == null ? null : frame.at().toString());
        map.put("mjpegPath", "/api/company/cameras/" + camera.getId() + "/live.mjpeg");
        map.put("jpegPath", "/api/company/cameras/" + camera.getId() + "/live.jpg");
        return map;
    }

    /** Último JPEG em memória (sem disco). */
    public byte[] latestJpeg(Long cameraId) {
        requireCamera(cameraId);
        LiveFrameHub.Frame frame = liveFrameHub.get(cameraId);
        return frame == null ? null : frame.jpeg();
    }

    public StreamingResponseBody mjpeg(Long cameraId) {
        requireCamera(cameraId);
        return outputStream -> {
            try {
                writeMjpeg(cameraId, outputStream);
            } catch (Exception ex) {
                // Cliente desconectou ou stream encerrado
            }
        };
    }

    private void writeMjpeg(Long cameraId, OutputStream out) throws Exception {
        byte[] lastSent = null;
        long lastWriteAt = 0L;
        long lastSeenFrameAt = System.currentTimeMillis();
        while (!Thread.currentThread().isInterrupted()) {
            LiveFrameHub.Frame frame = liveFrameHub.get(cameraId);
            long now = System.currentTimeMillis();
            if (frame != null) {
                lastSeenFrameAt = now;
                byte[] jpeg = frame.jpeg();
                // Novo objeto no hub = frame novo; keepalive só se ficar parado
                boolean changed = jpeg != lastSent;
                if (changed || now - lastWriteAt >= 250L) {
                    writePart(out, jpeg);
                    lastSent = jpeg;
                    lastWriteAt = now;
                }
            } else if (now - lastSeenFrameAt > MAX_IDLE_MS) {
                break;
            }
            Thread.sleep(20);
        }
    }

    private void writePart(OutputStream out, byte[] jpeg) throws Exception {
        String header = "--" + BOUNDARY + "\r\n"
                + "Content-Type: image/jpeg\r\n"
                + "Content-Length: " + jpeg.length + "\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.US_ASCII));
        out.write(jpeg);
        out.write("\r\n".getBytes(StandardCharsets.US_ASCII));
        out.flush();
    }

    private Camera requireCamera(Long cameraId) {
        cameraRepository.findById(cameraId)
                .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada"));
        companyOpsService.getCamera(cameraId);
        return cameraRepository.findById(cameraId).orElseThrow();
    }

    public static String boundary() {
        return BOUNDARY;
    }
}

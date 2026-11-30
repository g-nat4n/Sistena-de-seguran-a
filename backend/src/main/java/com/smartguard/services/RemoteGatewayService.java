package com.smartguard.services;

import com.smartguard.entities.Camera;
import com.smartguard.security.SecretEncryptionService;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class RemoteGatewayService {

    private final SecretEncryptionService secretEncryptionService;

    @Value("${smartguard.remote.enabled:false}")
    private boolean enabled;

    @Value("${smartguard.remote.viewer-base-url:}")
    private String viewerBaseUrl;

    @Value("${smartguard.remote.path-prefix:smartguard}")
    private String pathPrefix;

    public boolean isEnabled() {
        return enabled && viewerBaseUrl != null && !viewerBaseUrl.isBlank();
    }

    public boolean isRemoteAvailable(Camera camera) {
        return isEnabled() && camera.hasRtspCredentials();
    }

    public String buildStreamPath(Camera camera) {
        String prefix = sanitizeSegment(pathPrefix);
        String identifier = sanitizeSegment(camera.getIdentifier());
        if (prefix.isBlank()) {
            return identifier;
        }
        return prefix + "/" + identifier;
    }

    public String buildViewerUrl(Camera camera) {
        if (!isRemoteAvailable(camera)) {
            return null;
        }
        return normalizedViewerBaseUrl() + "/" + buildStreamPath(camera);
    }

    public String buildWhepUrl(Camera camera) {
        String viewer = buildViewerUrl(camera);
        return viewer == null ? null : viewer + "/whep";
    }

    public List<RemoteStreamConfig> buildRemoteStreamConfigs(List<Camera> cameras) {
        if (!isEnabled()) {
            return List.of();
        }
        return cameras.stream()
                .filter(Camera::hasRtspCredentials)
                .map(camera -> new RemoteStreamConfig(
                        camera.getId(),
                        camera.getName(),
                        camera.getIdentifier(),
                        buildStreamPath(camera),
                        buildAuthenticatedRtspUrl(camera)
                ))
                .toList();
    }

    private String buildAuthenticatedRtspUrl(Camera camera) {
        String password = secretEncryptionService.decrypt(camera.getRtspPasswordEnc());
        int port = camera.getRtspPort() == null ? 554 : camera.getRtspPort();
        return "rtsp://"
                + urlEncode(camera.getRtspUsername())
                + ":"
                + urlEncode(password)
                + "@"
                + camera.getRtspHost()
                + ":"
                + port
                + camera.getRtspPath();
    }

    private String normalizedViewerBaseUrl() {
        String value = viewerBaseUrl == null ? "" : viewerBaseUrl.trim();
        while (value.endsWith("/")) {
            value = value.substring(0, value.length() - 1);
        }
        return value;
    }

    private String sanitizeSegment(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9._/-]+", "-")
                .replaceAll("/+", "/")
                .replaceAll("(^/+|/+$)", "")
                .replaceAll("-{2,}", "-");
        return normalized;
    }

    private String urlEncode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20");
    }

    public record RemoteStreamConfig(
            Long cameraId,
            String cameraName,
            String cameraIdentifier,
            String streamPath,
            String rtspUrl
    ) {
    }
}

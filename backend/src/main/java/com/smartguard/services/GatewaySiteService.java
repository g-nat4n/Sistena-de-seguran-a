package com.smartguard.services;

import com.smartguard.dto.gateway.GatewaySiteOverviewResponse;
import com.smartguard.entities.Alert;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.enums.CameraStatus;
import com.smartguard.entities.enums.StreamState;
import com.smartguard.repositories.AlertRepository;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.GatewayRepository;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class GatewaySiteService {

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final AlertRepository alertRepository;
    private final RemoteGatewayService remoteGatewayService;

    @Value("${smartguard.gateway.device-key:}")
    private String configuredDeviceKey;

    @Value("${smartguard.remote.viewer-base-url:}")
    private String configuredViewerBaseUrl;

    @Transactional(readOnly = true)
    public GatewaySiteOverviewResponse overviewByDeviceKey(String deviceKey) {
        if (deviceKey == null || deviceKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "X-Device-Key obrigatório");
        }
        String key = deviceKey.trim();
        Gateway localGateway = gatewayRepository.findByDeviceKey(key).orElse(null);
        boolean keyMatchesConfig = configuredDeviceKey != null
                && !configuredDeviceKey.isBlank()
                && configuredDeviceKey.trim().equals(key);

        if (localGateway == null && !keyMatchesConfig) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Device key inválida para este site");
        }

        String gatewayName = localGateway != null ? localGateway.getName() : "SmartGuard site";
        String status = localGateway != null ? localGateway.getStatus().name() : "ONLINE";

        List<Camera> cameras = cameraRepository.findAllByOrderByNameAsc();
        List<GatewaySiteOverviewResponse.SiteCameraItem> cameraItems = cameras.stream()
                .map(this::toCameraItem)
                .toList();

        List<Alert> alerts = alertRepository.findAllByOrderByOccurredAtDesc(PageRequest.of(0, 30));
        List<GatewaySiteOverviewResponse.SiteAlertItem> alertItems = alerts.stream()
                .map(this::toAlertItem)
                .toList();

        String viewer = blankToNull(configuredViewerBaseUrl);
        if (viewer == null && localGateway != null) {
            viewer = blankToNull(localGateway.getViewerBaseUrl());
        }

        return new GatewaySiteOverviewResponse(
                key,
                gatewayName,
                status,
                Instant.now(),
                viewer,
                cameraItems,
                alertItems
        );
    }

    private GatewaySiteOverviewResponse.SiteCameraItem toCameraItem(Camera camera) {
        boolean online = camera.getStatus() == CameraStatus.ONLINE
                || camera.getStreamState() == StreamState.CONNECTED;
        String viewerUrl = remoteGatewayService.buildViewerUrl(camera);
        String whepUrl = remoteGatewayService.buildWhepUrl(camera);
        if (viewerUrl == null && configuredViewerBaseUrl != null && !configuredViewerBaseUrl.isBlank()) {
            String base = trimSlash(configuredViewerBaseUrl);
            String path = remoteGatewayService.buildStreamPath(camera);
            viewerUrl = base + "/" + path;
            whepUrl = viewerUrl + "/whep";
        }
        return new GatewaySiteOverviewResponse.SiteCameraItem(
                camera.getId(),
                camera.getName(),
                camera.getIdentifier(),
                camera.getStatus() == null ? null : camera.getStatus().name(),
                camera.getStreamState() == null ? null : camera.getStreamState().name(),
                camera.getLastSeenAt(),
                online,
                viewerUrl,
                whepUrl
        );
    }

    private GatewaySiteOverviewResponse.SiteAlertItem toAlertItem(Alert alert) {
        Camera camera = alert.getCamera();
        return new GatewaySiteOverviewResponse.SiteAlertItem(
                alert.getId(),
                alert.getType() == null ? null : alert.getType().name(),
                alert.getPriority() == null ? null : alert.getPriority().name(),
                alert.getStatus() == null ? null : alert.getStatus().name(),
                alert.getDescription(),
                alert.getOccurredAt(),
                camera == null ? null : camera.getId(),
                camera == null ? null : camera.getName()
        );
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String trimSlash(String value) {
        String v = value.trim();
        while (v.endsWith("/")) {
            v = v.substring(0, v.length() - 1);
        }
        return v;
    }
}

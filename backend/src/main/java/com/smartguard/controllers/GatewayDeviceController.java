package com.smartguard.controllers;

import com.smartguard.dto.company.CompanyAlertResponse;
import com.smartguard.dto.company.CompanyCameraResponse;
import com.smartguard.dto.company.GatewayAlertIngestRequest;
import com.smartguard.dto.company.GatewayCameraSnapshotRequest;
import com.smartguard.dto.company.GatewayHeartbeatRequest;
import com.smartguard.dto.company.GatewayResponse;
import com.smartguard.security.GatewayDeviceRateLimiter;
import com.smartguard.services.CompanyOpsService;
import com.smartguard.services.GatewayAlertIngestService;
import com.smartguard.services.GatewayCameraSnapshotIngestService;
import com.smartguard.services.GatewayLiveFrameIngestService;
import java.util.Map;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoints de dispositivo (edge): heartbeat e ingestão de alertas com deviceKey.
 */
@RestController
@RequestMapping("/api/gateway")
@RequiredArgsConstructor
public class GatewayDeviceController {

    private final CompanyOpsService companyOpsService;
    private final GatewayAlertIngestService gatewayAlertIngestService;
    private final GatewayCameraSnapshotIngestService gatewayCameraSnapshotIngestService;
    private final GatewayLiveFrameIngestService gatewayLiveFrameIngestService;
    private final GatewayDeviceRateLimiter gatewayDeviceRateLimiter;

    @PostMapping("/heartbeat")
    public GatewayResponse heartbeat(
            @Valid @RequestBody GatewayHeartbeatRequest request,
            HttpServletRequest http
    ) {
        gatewayDeviceRateLimiter.check(request.deviceKey() + "|" + clientIp(http));
        return companyOpsService.heartbeat(request);
    }

    @PostMapping("/alerts")
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyAlertResponse ingestAlert(
            @Valid @RequestBody GatewayAlertIngestRequest request,
            HttpServletRequest http
    ) {
        gatewayDeviceRateLimiter.check(request.deviceKey() + "|alerts|" + clientIp(http));
        return gatewayAlertIngestService.ingest(request);
    }

    @PostMapping("/cameras/snapshot")
    public CompanyCameraResponse ingestCameraSnapshot(
            @Valid @RequestBody GatewayCameraSnapshotRequest request,
            HttpServletRequest http
    ) {
        gatewayDeviceRateLimiter.checkSnapshot(request.deviceKey() + "|snap|" + clientIp(http));
        return gatewayCameraSnapshotIngestService.ingest(request);
    }

    /** Frame ao vivo (só memória) — alto volume, sem gravar evidência. */
    @PostMapping("/cameras/live-frame")
    public Map<String, Object> ingestLiveFrame(
            @Valid @RequestBody GatewayCameraSnapshotRequest request,
            HttpServletRequest http
    ) {
        gatewayDeviceRateLimiter.checkSnapshot(request.deviceKey() + "|live|" + clientIp(http));
        return gatewayLiveFrameIngestService.ingest(request);
    }

    /** Frame ao vivo binário (mais rápido que JSON+Base64). */
    @PostMapping(
            value = "/cameras/live-frame-bin",
            consumes = {MediaType.IMAGE_JPEG_VALUE, MediaType.APPLICATION_OCTET_STREAM_VALUE, MediaType.ALL_VALUE}
    )
    public Map<String, Object> ingestLiveFrameBinary(
            @RequestHeader("X-Device-Key") String deviceKey,
            @RequestHeader("X-Camera-Identifier") String cameraIdentifier,
            @RequestHeader(value = "X-Camera-Name", required = false) String cameraName,
            @RequestHeader(value = "X-Camera-Location", required = false) String cameraLocation,
            @RequestBody byte[] jpeg,
            HttpServletRequest http
    ) {
        gatewayDeviceRateLimiter.checkSnapshot(deviceKey + "|live|" + clientIp(http));
        return gatewayLiveFrameIngestService.ingestBytes(
                deviceKey, cameraIdentifier, cameraName, cameraLocation, jpeg
        );
    }

    private static String clientIp(HttpServletRequest http) {
        String forwarded = http.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return http.getRemoteAddr() == null ? "" : http.getRemoteAddr();
    }
}

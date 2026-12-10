package com.smartguard.controllers;

import com.smartguard.dto.company.GatewayHeartbeatRequest;
import com.smartguard.dto.company.GatewayResponse;
import com.smartguard.services.CompanyOpsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoint de dispositivo (edge): heartbeat do gateway com deviceKey.
 */
@RestController
@RequestMapping("/api/gateway")
@RequiredArgsConstructor
public class GatewayDeviceController {

    private final CompanyOpsService companyOpsService;

    @PostMapping("/heartbeat")
    public GatewayResponse heartbeat(@Valid @RequestBody GatewayHeartbeatRequest request) {
        return companyOpsService.heartbeat(request);
    }
}

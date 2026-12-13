package com.smartguard.controllers;

import com.smartguard.services.CloudGatewayHeartbeatService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Status/teste do heartbeat loja → nuvem (uso local / Este PC). */
@RestController
@RequestMapping("/api/local/cloud-gateway")
@RequiredArgsConstructor
public class CloudGatewayLocalController {

    private final CloudGatewayHeartbeatService cloudGatewayHeartbeatService;

    @GetMapping("/status")
    public Map<String, Object> status() {
        return cloudGatewayHeartbeatService.status();
    }

    @PostMapping("/heartbeat")
    public Map<String, Object> heartbeatNow() {
        return cloudGatewayHeartbeatService.sendHeartbeat();
    }
}

package com.smartguard.controllers;

import com.smartguard.dto.gateway.GatewaySiteOverviewResponse;
import com.smartguard.services.GatewaySiteService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Visão do site para o painel cloud, autenticada pela deviceKey do gateway.
 */
@RestController
@RequestMapping("/api/gateway")
@RequiredArgsConstructor
public class GatewaySiteController {

    private final GatewaySiteService gatewaySiteService;

    @GetMapping("/site-overview")
    public GatewaySiteOverviewResponse siteOverview(
            @RequestHeader(value = "X-Device-Key", required = false) String deviceKey
    ) {
        return gatewaySiteService.overviewByDeviceKey(deviceKey);
    }
}

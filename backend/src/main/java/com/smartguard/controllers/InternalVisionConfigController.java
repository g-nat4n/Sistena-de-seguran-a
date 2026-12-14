package com.smartguard.controllers;

import com.smartguard.dto.camera.CameraZonesResponse;
import com.smartguard.dto.settings.BehaviorRuleResponse;
import com.smartguard.dto.settings.DetectionConfigItem;
import com.smartguard.services.BehaviorRuleService;
import com.smartguard.services.CameraZoneService;
import com.smartguard.services.SettingsService;
import com.smartguard.services.TrainingSampleService;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Configuração de visão para o Vision Service (zonas + regras).
 */
@RestController
@RequestMapping("/api/internal/vision")
@RequiredArgsConstructor
public class InternalVisionConfigController {

    private final CameraZoneService cameraZoneService;
    private final BehaviorRuleService behaviorRuleService;
    private final SettingsService settingsService;
    private final TrainingSampleService trainingSampleService;

    @Value("${smartguard.vision.service-token}")
    private String serviceToken;

    @GetMapping("/cameras/{cameraId}/zones")
    public CameraZonesResponse zones(
            @PathVariable Long cameraId,
            @RequestHeader(value = "X-Service-Token", required = false) String token
    ) {
        assertToken(token);
        return cameraZoneService.get(cameraId);
    }

    @GetMapping("/rules")
    public Map<String, Object> rules(
            @RequestHeader(value = "X-Service-Token", required = false) String token
    ) {
        assertToken(token);
        List<BehaviorRuleResponse> custom = List.of();
        List<DetectionConfigItem> catalog = List.of();
        Map<String, Object> accuracy = Map.of("suggestedMinConfidence", 0.50);
        try {
            custom = behaviorRuleService.list();
        } catch (Exception ignored) {
            // Vision segue com catálogo vazio / tipos core
        }
        try {
            catalog = settingsService.getStoreSettings().detectionConfigs();
        } catch (Exception ignored) {
            // Sem loja ainda — Vision não deve ficar sem alertar
        }
        try {
            accuracy = trainingSampleService.accuracyHints();
        } catch (Exception ignored) {
            // mantém default
        }
        return Map.of(
                "catalog", catalog,
                "customRules", custom,
                "accuracy", accuracy
        );
    }

    private void assertToken(String token) {
        if (token == null || !token.equals(serviceToken)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token de serviço inválido");
        }
    }
}

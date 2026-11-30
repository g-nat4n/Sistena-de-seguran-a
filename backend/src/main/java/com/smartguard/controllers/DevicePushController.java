package com.smartguard.controllers;

import com.smartguard.dto.device.RegisterPushTokenRequest;
import com.smartguard.services.DevicePushService;
import jakarta.validation.Valid;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/devices")
@RequiredArgsConstructor
public class DevicePushController {

    private final DevicePushService devicePushService;

    @PostMapping("/push-token")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void register(
            @AuthenticationPrincipal UserDetails principal,
            @Valid @RequestBody RegisterPushTokenRequest request
    ) {
        devicePushService.register(principal.getUsername(), request);
    }

    @DeleteMapping("/push-token")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unregister(@RequestParam String token) {
        devicePushService.unregister(token);
    }

    @PostMapping("/push-token/ping")
    public Map<String, Object> ping(@AuthenticationPrincipal UserDetails principal) {
        return Map.of(
                "ok", true,
                "user", principal.getUsername()
        );
    }
}

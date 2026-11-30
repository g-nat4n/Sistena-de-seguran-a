package com.smartguard.services;

import com.smartguard.dto.device.RegisterPushTokenRequest;
import com.smartguard.entities.DevicePushToken;
import com.smartguard.entities.User;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.DevicePushTokenRepository;
import com.smartguard.repositories.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DevicePushService {

    private final DevicePushTokenRepository devicePushTokenRepository;
    private final UserRepository userRepository;

    @Transactional
    public void register(String email, RegisterPushTokenRequest request) {
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
        String token = request.token().trim();
        String platform = request.platform() == null || request.platform().isBlank()
                ? "android"
                : request.platform().trim().toLowerCase();

        DevicePushToken entity = devicePushTokenRepository.findByToken(token)
                .orElseGet(() -> DevicePushToken.builder().token(token).build());
        entity.setUser(user);
        entity.setPlatform(platform);
        entity.setToken(token);
        devicePushTokenRepository.save(entity);
    }

    @Transactional
    public void unregister(String token) {
        if (token == null || token.isBlank()) return;
        devicePushTokenRepository.deleteByToken(token.trim());
    }
}

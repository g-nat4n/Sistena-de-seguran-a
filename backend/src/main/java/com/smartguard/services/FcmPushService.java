package com.smartguard.services;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.AndroidNotification;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;
import com.smartguard.entities.DevicePushToken;
import com.smartguard.repositories.DevicePushTokenRepository;
import jakarta.annotation.PostConstruct;
import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class FcmPushService {

    private final DevicePushTokenRepository devicePushTokenRepository;

    @Value("${smartguard.fcm.enabled:false}")
    private boolean enabled;

    @Value("${smartguard.fcm.credentials-file:}")
    private String credentialsFile;

    @Value("${smartguard.fcm.credentials-json:}")
    private String credentialsJson;

    private boolean ready;

    @PostConstruct
    void init() {
        if (!enabled) {
            log.info("FCM desabilitado (smartguard.fcm.enabled=false)");
            return;
        }
        try {
            if (FirebaseApp.getApps().isEmpty()) {
                GoogleCredentials credentials = loadCredentials();
                if (credentials == null) {
                    log.warn("FCM habilitado, mas sem credenciais. Defina FCM_CREDENTIALS_FILE ou FCM_CREDENTIALS_JSON.");
                    return;
                }
                FirebaseOptions options = FirebaseOptions.builder()
                        .setCredentials(credentials)
                        .build();
                FirebaseApp.initializeApp(options);
            }
            ready = true;
            log.info("FCM inicializado");
        } catch (Exception ex) {
            ready = false;
            log.warn("Falha ao iniciar FCM: {}", ex.toString());
        }
    }

    public boolean isReady() {
        return ready;
    }

    public List<String> sendToAll(String title, String body, String alertId) {
        List<String> results = new ArrayList<>();
        if (!ready) {
            results.add("FCM não configurado");
            return results;
        }
        List<DevicePushToken> tokens = devicePushTokenRepository.findAllByOrderByUpdatedAtDesc();
        if (tokens.isEmpty()) {
            results.add("Nenhum dispositivo registrado");
            return results;
        }
        for (DevicePushToken item : tokens) {
            try {
                Message message = Message.builder()
                        .setToken(item.getToken())
                        .setNotification(Notification.builder()
                                .setTitle(title)
                                .setBody(body)
                                .build())
                        .putData("alertId", alertId == null ? "" : alertId)
                        .putData("title", title)
                        .putData("body", body)
                        .setAndroidConfig(AndroidConfig.builder()
                                .setPriority(AndroidConfig.Priority.HIGH)
                                .setNotification(AndroidNotification.builder()
                                        .setChannelId("smartguard-alerts")
                                        .setSound("default")
                                        .setPriority(AndroidNotification.Priority.HIGH)
                                        .build())
                                .build())
                        .build();
                String id = FirebaseMessaging.getInstance().send(message);
                results.add("OK " + item.getPlatform() + " msg=" + id);
            } catch (Exception ex) {
                String msg = ex.getMessage() == null ? ex.toString() : ex.getMessage();
                results.add("Falha token …" + tail(item.getToken()) + ": " + msg);
                if (msg.toLowerCase().contains("registration-token-not-registered")
                        || msg.toLowerCase().contains("requested entity was not found")) {
                    devicePushTokenRepository.deleteByToken(item.getToken());
                }
            }
        }
        return results;
    }

    private GoogleCredentials loadCredentials() throws Exception {
        if (credentialsJson != null && !credentialsJson.isBlank()) {
            try (InputStream in = new ByteArrayInputStream(credentialsJson.getBytes(StandardCharsets.UTF_8))) {
                return GoogleCredentials.fromStream(in);
            }
        }
        if (credentialsFile != null && !credentialsFile.isBlank()) {
            Path path = Path.of(credentialsFile);
            if (!Files.exists(path)) {
                return null;
            }
            try (InputStream in = new FileInputStream(path.toFile())) {
                return GoogleCredentials.fromStream(in);
            }
        }
        return null;
    }

    private static String tail(String token) {
        if (token == null || token.length() < 8) return String.valueOf(token);
        return token.substring(token.length() - 8);
    }
}

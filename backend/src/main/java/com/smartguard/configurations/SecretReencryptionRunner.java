package com.smartguard.configurations;

import com.smartguard.entities.Camera;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.security.SecretEncryptionService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Regrava, na subida, as senhas de câmera cifradas no formato antigo (chave "completada")
 * no formato v2 (Base64 de 32 bytes ou HKDF). Idempotente: o que já está em v2 é ignorado.
 * Se uma senha antiga não abrir (CRYPTO_SECRET trocado), ela fica como está e o erro vai
 * para o log, sem impedir a subida.
 */
@Component
@Order(0)
@RequiredArgsConstructor
public class SecretReencryptionRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SecretReencryptionRunner.class);

    private final CameraRepository cameraRepository;
    private final SecretEncryptionService secretEncryptionService;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int migrated = 0;
        int failed = 0;
        for (Camera camera : cameraRepository.findAll()) {
            String enc = camera.getRtspPasswordEnc();
            if (!secretEncryptionService.isLegacy(enc)) {
                continue;
            }
            try {
                String plain = secretEncryptionService.decrypt(enc);
                camera.setRtspPasswordEnc(secretEncryptionService.encrypt(plain));
                cameraRepository.save(camera);
                migrated++;
            } catch (RuntimeException ex) {
                failed++;
                log.error("Senha RTSP da câmera {} não abriu com a chave antiga; mantida como está.", camera.getId());
            }
        }
        if (migrated > 0 || failed > 0) {
            log.info("Senhas de câmera regravadas no formato v2: {} (falhas: {}).", migrated, failed);
        }
    }
}

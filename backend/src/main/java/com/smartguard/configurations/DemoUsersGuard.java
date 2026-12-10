package com.smartguard.configurations;

import com.smartguard.entities.Role;
import com.smartguard.entities.User;
import com.smartguard.repositories.RoleRepository;
import com.smartguard.repositories.UserRepository;
import com.smartguard.security.SecretsPolicy;
import com.smartguard.services.AuditService;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HashSet;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Usuários de demonstração (senha {@code admin123}) só valem em desenvolvimento.
 *
 * <p>As migrações antigas (V2, V3, V15 no Postgres; V11 no SQLite) criam esses usuários. Elas não
 * podem ser editadas sem quebrar o checksum do Flyway em bancos já existentes, então a proteção é
 * feita aqui: em modo estrito (nuvem), na subida, todo usuário com a senha de demonstração é
 * desativado e recebe uma senha aleatória. Isso vale para bancos novos e antigos.
 *
 * <p>O primeiro administrador da nuvem é criado por variável de ambiente:
 * {@code BOOTSTRAP_ADMIN_EMAIL} e {@code BOOTSTRAP_ADMIN_PASSWORD} (mínimo de 12 caracteres),
 * só se ainda não houver nenhum administrador ativo. Depois de criado, remova as variáveis.
 */
@Component
@Order(1)
@RequiredArgsConstructor
public class DemoUsersGuard implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoUsersGuard.class);
    private static final String DEMO_PASSWORD = "admin123";
    /** Hashes BCrypt de admin123 gravados nas migrações. */
    private static final Set<String> DEMO_HASHES = Set.of(
            "$2a$10$DYGPF372l7HekHsaejB1QO0xgNRUjVcY2/2v0qxkWJNgkt/XW0aLa",
            "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"
    );
    private static final int MIN_ADMIN_PASSWORD = 12;

    private final Environment env;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final SecureRandom random = new SecureRandom();

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean strict = SecretsPolicy.isStrict(env);
        int found = 0;
        for (User user : userRepository.findAll()) {
            if (!usesDemoPassword(user)) {
                continue;
            }
            found++;
            if (!strict) {
                continue;
            }
            user.setActive(false);
            user.setPasswordHash(passwordEncoder.encode(randomPassword()));
            userRepository.save(user);
            auditService.record("DEMO_USER_DISABLED", user.getEmail(),
                    "Usuário com senha de demonstração desativado na subida (modo estrito)", null);
        }
        if (found > 0) {
            if (strict) {
                log.warn("{} usuário(s) com a senha de demonstração foram desativados (modo estrito).", found);
            } else {
                log.warn("{} usuário(s) com a senha de demonstração admin123. Aceito só fora da nuvem.", found);
            }
        }
        if (strict) {
            bootstrapAdminFromEnv();
        }
    }

    private boolean usesDemoPassword(User user) {
        String hash = user.getPasswordHash();
        if (hash == null || !user.isActive()) {
            return false;
        }
        if (DEMO_HASHES.contains(hash)) {
            return true;
        }
        // Contas de exemplo com outro hash: confere a senha só nelas (BCrypt é caro).
        String email = user.getEmail() == null ? "" : user.getEmail().toLowerCase();
        return email.endsWith("@smartguard.local") && passwordEncoder.matches(DEMO_PASSWORD, hash);
    }

    private void bootstrapAdminFromEnv() {
        String email = env.getProperty("BOOTSTRAP_ADMIN_EMAIL", "").trim().toLowerCase();
        String password = env.getProperty("BOOTSTRAP_ADMIN_PASSWORD", "");
        if (email.isEmpty() && password.isEmpty()) {
            if (!hasActiveAdmin()) {
                log.warn("Nenhum administrador ativo. Defina BOOTSTRAP_ADMIN_EMAIL e BOOTSTRAP_ADMIN_PASSWORD "
                        + "para criar o primeiro.");
            }
            return;
        }
        if (hasActiveAdmin()) {
            log.info("Já existe administrador ativo; BOOTSTRAP_ADMIN_* ignorado. Remova essas variáveis.");
            return;
        }
        if (email.isEmpty() || !email.contains("@") || password.length() < MIN_ADMIN_PASSWORD
                || DEMO_PASSWORD.equals(password)) {
            throw new IllegalStateException("BOOTSTRAP_ADMIN_EMAIL precisa ser um e-mail e BOOTSTRAP_ADMIN_PASSWORD "
                    + "ter pelo menos " + MIN_ADMIN_PASSWORD + " caracteres.");
        }
        Role admin = roleRepository.findByName("ADMIN")
                .orElseThrow(() -> new IllegalStateException("Papel ADMIN não encontrado no banco."));
        User user = userRepository.findByEmail(email).orElseGet(User::new);
        if (user.getName() == null) {
            user.setName("Administrador");
        }
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setActive(true);
        if (user.getRoles() == null) {
            user.setRoles(new HashSet<>());
        }
        user.getRoles().add(admin);
        userRepository.save(user);
        auditService.record("BOOTSTRAP_ADMIN_CREATED", email, "Primeiro administrador criado por variável de ambiente", null);
        log.warn("Administrador {} criado a partir de BOOTSTRAP_ADMIN_*. Remova essas variáveis do ambiente.", email);
    }

    private boolean hasActiveAdmin() {
        return userRepository.findAll().stream()
                .anyMatch(u -> u.isActive() && u.getRoles().stream().anyMatch(r -> "ADMIN".equals(r.getName())));
    }

    private String randomPassword() {
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}

package com.smartguard.security;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Confere os segredos antes de os serviços que dependem deles serem criados
 * ({@link JwtService} e {@link SecretEncryptionService} usam {@code @DependsOn}).
 *
 * <p>Em modo estrito (nuvem), a aplicação não sobe com segredo ausente, curto ou de exemplo.
 * Em qualquer modo, segredo vazio impede a subida: um token vazio deixaria rotas internas
 * aceitarem um cabeçalho vazio.
 */
@Component("startupSecretsValidator")
public class StartupSecretsValidator {

    private static final Logger log = LoggerFactory.getLogger(StartupSecretsValidator.class);

    public StartupSecretsValidator(Environment env) {
        Map<String, String> secrets = new LinkedHashMap<>();
        secrets.put("JWT_SECRET", env.getProperty("smartguard.jwt.secret"));
        secrets.put("CRYPTO_SECRET", env.getProperty("smartguard.crypto.secret"));
        secrets.put("VISION_SERVICE_TOKEN", env.getProperty("smartguard.vision.service-token"));

        boolean strict = SecretsPolicy.isStrict(env);
        List<String> problems = new ArrayList<>();
        for (Map.Entry<String, String> e : secrets.entrySet()) {
            String value = e.getValue();
            if (value == null || value.isBlank()) {
                problems.add(e.getKey() + " não definido");
                continue;
            }
            if (strict) {
                String problem = SecretsPolicy.problemInStrictMode(value);
                if (problem != null) {
                    problems.add(e.getKey() + " " + problem);
                }
            } else if (SecretsPolicy.isKnownDefault(value)) {
                log.warn("{} está com o valor de exemplo do repositório. Aceito só fora da nuvem (modo não estrito).",
                        e.getKey());
            }
        }

        if (!problems.isEmpty()) {
            throw new IllegalStateException(
                    "Segredos inválidos" + (strict ? " (modo estrito: perfil postgres/prod)" : "") + ": "
                            + String.join("; ", problems)
                            + ". Gere valores com `openssl rand -base64 32` e defina no .env. "
                            + "Só para desenvolvimento local com Postgres: ALLOW_DEV_SECRETS=true.");
        }
        log.info("Segredos conferidos (modo {}).", strict ? "estrito" : "local");
    }
}

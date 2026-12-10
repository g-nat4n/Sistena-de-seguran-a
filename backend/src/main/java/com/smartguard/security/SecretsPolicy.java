package com.smartguard.security;

import java.util.Arrays;
import java.util.Set;
import org.springframework.core.env.Environment;

/**
 * Regras para os segredos da aplicação (JWT, criptografia e token do serviço de visão).
 *
 * <p>Modo estrito: perfil {@code postgres} (nuvem) ou {@code prod}, ou
 * {@code smartguard.security.strict-secrets=true}. Nele, segredo vazio, curto (menos de 32
 * caracteres) ou igual a um valor de exemplo conhecido impede a aplicação de subir.
 * Para desenvolvimento local com Postgres, defina {@code ALLOW_DEV_SECRETS=true}.
 *
 * <p>O app desktop (perfil {@code sqlite}) continua aceitando os valores de exemplo, com aviso
 * no log, porque cada instalação é local e hoje não recebe segredos próprios.
 */
public final class SecretsPolicy {

    public static final int MIN_LENGTH = 32;

    /** Valores de exemplo que já foram publicados no repositório. Nunca valem em produção. */
    static final Set<String> KNOWN_DEFAULTS = Set.of(
            "SmartGuardAiDevSecretKey_ChangeMe_32charsMin!!",
            "SmartGuardCryptoDevKey_ChangeInProd_32b",
            "smartguard-vision-dev-token",
            "change-me",
            "changeme"
    );

    private SecretsPolicy() {
    }

    public static boolean isStrict(Environment env) {
        if (env.getProperty("smartguard.security.allow-dev-secrets", Boolean.class, false)) {
            return false;
        }
        if (env.getProperty("smartguard.security.strict-secrets", Boolean.class, false)) {
            return true;
        }
        return Arrays.stream(env.getActiveProfiles())
                .anyMatch(p -> p.equalsIgnoreCase("postgres") || p.equalsIgnoreCase("prod"));
    }

    /** Devolve o problema do segredo, ou {@code null} se ele é aceitável no modo estrito. */
    public static String problemInStrictMode(String value) {
        if (value == null || value.isBlank()) {
            return "não definido";
        }
        if (KNOWN_DEFAULTS.contains(value.trim())) {
            return "é o valor de exemplo publicado no repositório";
        }
        if (value.trim().length() < MIN_LENGTH) {
            return "tem menos de " + MIN_LENGTH + " caracteres";
        }
        return null;
    }

    public static boolean isKnownDefault(String value) {
        return value != null && KNOWN_DEFAULTS.contains(value.trim());
    }
}

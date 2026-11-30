package com.smartguard.configurations;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class CorsConfig {

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${smartguard.cors.allowed-origins}") String allowedOrigins) {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = new ArrayList<>(Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList());
        // Electron loadFile usa origin "null"
        if (!origins.contains("null")) {
            origins.add("null");
        }

        boolean wildcard = origins.stream().anyMatch("*"::equals);
        List<String> patterns = List.of(
                "http://localhost:*",
                "https://localhost",
                "https://localhost:*",
                "http://127.0.0.1:*",
                "https://127.0.0.1",
                "https://127.0.0.1:*",
                "http://192.168.*:*",
                "http://10.*:*",
                "http://172.16.*:*",
                "http://172.17.*:*",
                "http://172.18.*:*",
                "http://172.19.*:*",
                "http://172.2*:*",
                "http://172.3*:*",
                "http://100.*:*",
                "capacitor://*",
                "ionic://*",
                "app://*",
                "file://*",
                "null"
        );

        if (wildcard) {
            // Com credentials não dá para usar "*". Usamos padrões de LAN/Tailscale/desktop.
            config.setAllowedOriginPatterns(patterns);
        } else {
            config.setAllowedOrigins(origins);
            config.setAllowedOriginPatterns(patterns);
        }
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}

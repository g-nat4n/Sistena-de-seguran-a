package com.smartguard.security;

import com.smartguard.exceptions.BusinessException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

/** Limite simples por deviceKey/IP para endpoints públicos do gateway. */
@Component
public class GatewayDeviceRateLimiter {

    private static final int MAX_PER_MINUTE = 60;

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public void check(String key) {
        String k = key == null || key.isBlank() ? "unknown" : key.trim();
        long minute = Instant.now().getEpochSecond() / 60;
        Window window = windows.compute(k, (ignored, prev) -> {
            if (prev == null || prev.minute != minute) {
                return new Window(minute, new AtomicInteger(1));
            }
            prev.count.incrementAndGet();
            return prev;
        });
        if (window.count.get() > MAX_PER_MINUTE) {
            throw new BusinessException("Muitas requisições do gateway. Tente novamente em instantes.");
        }
    }

    private record Window(long minute, AtomicInteger count) {
    }
}

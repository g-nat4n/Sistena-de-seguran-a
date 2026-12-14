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

    /** Heartbeat/alertas. */
    private static final int MAX_PER_MINUTE = 120;
    /**
     * Snapshots: várias câmeras a cada ~4s (ex.: 8 cams × 15 = 120/min).
     * O limite antigo (60) cortava o preview no painel após poucos envios.
     */
    /** Snapshots + live-frame (~5 FPS × N câmeras). */
    private static final int MAX_SNAPSHOTS_PER_MINUTE = 3600;

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public void check(String key) {
        check(key, MAX_PER_MINUTE);
    }

    public void checkSnapshot(String key) {
        check(key, MAX_SNAPSHOTS_PER_MINUTE);
    }

    public void check(String key, int maxPerMinute) {
        String k = key == null || key.isBlank() ? "unknown" : key.trim();
        int limit = Math.max(1, maxPerMinute);
        long minute = Instant.now().getEpochSecond() / 60;
        Window window = windows.compute(k, (ignored, prev) -> {
            if (prev == null || prev.minute != minute) {
                return new Window(minute, new AtomicInteger(1));
            }
            prev.count.incrementAndGet();
            return prev;
        });
        if (window.count.get() > limit) {
            throw new BusinessException("Muitas requisições do gateway. Tente novamente em instantes.");
        }
    }

    private record Window(long minute, AtomicInteger count) {
    }
}

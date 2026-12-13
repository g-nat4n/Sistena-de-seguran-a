package com.smartguard.services;

import com.smartguard.entities.Gateway;
import com.smartguard.entities.enums.GatewayStatus;
import java.time.Duration;
import java.time.Instant;

/** Status efetivo do gateway com base no heartbeat recente (outbound). */
public final class GatewayPresence {

    public static final Duration ONLINE_WINDOW = Duration.ofSeconds(90);

    private GatewayPresence() {
    }

    public static boolean isRecentlySeen(Gateway gateway) {
        return isRecentlySeen(gateway == null ? null : gateway.getLastSeenAt());
    }

    public static boolean isRecentlySeen(Instant lastSeenAt) {
        return lastSeenAt != null && lastSeenAt.isAfter(Instant.now().minus(ONLINE_WINDOW));
    }

    /** ONLINE só com lastSeen recente; ONLINE antigo no DB vira OFFLINE. */
    public static String effectiveStatus(Gateway gateway) {
        if (gateway == null) {
            return GatewayStatus.PENDING.name();
        }
        if (isRecentlySeen(gateway)) {
            return GatewayStatus.ONLINE.name();
        }
        if (gateway.getStatus() == GatewayStatus.ONLINE) {
            return GatewayStatus.OFFLINE.name();
        }
        return gateway.getStatus() == null ? GatewayStatus.PENDING.name() : gateway.getStatus().name();
    }

    public static boolean isEffectivelyOnline(Gateway gateway) {
        return GatewayStatus.ONLINE.name().equals(effectiveStatus(gateway));
    }
}

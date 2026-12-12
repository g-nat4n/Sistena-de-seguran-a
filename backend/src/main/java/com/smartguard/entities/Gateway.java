package com.smartguard.entities;

import com.smartguard.entities.enums.GatewayStatus;
import com.smartguard.entities.enums.GatewayType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "gateways")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Gateway {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id")
    private Store store;

    @Column(name = "device_key", nullable = false, unique = true, length = 64)
    private String deviceKey;

    @Column(nullable = false, length = 120)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "gateway_type", nullable = false, length = 30)
    @Builder.Default
    private GatewayType gatewayType = GatewayType.GENERIC;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private GatewayStatus status;

    @Column(name = "last_seen_at")
    private Instant lastSeenAt;

    @Column(name = "snapshot_url", length = 500)
    private String snapshotUrl;

    @Column(name = "hls_url", length = 500)
    private String hlsUrl;

    /** URL da API do PC SmartGuard alcançável via VPN (ex.: http://10.10.0.2:8080/api). */
    @Column(name = "api_base_url", length = 500)
    private String apiBaseUrl;

    /** URL do MediaMTX/viewer remoto (ex.: http://10.10.0.2:8889). */
    @Column(name = "viewer_base_url", length = 500)
    private String viewerBaseUrl;

    /** Endpoint WireGuard / IP público de referência (não é RTSP). */
    @Column(name = "public_host", length = 255)
    private String publicHost;

    @Column(length = 500)
    private String notes;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
        if (status == null) {
            status = GatewayStatus.PENDING;
        }
        if (gatewayType == null) {
            gatewayType = GatewayType.GENERIC;
        }
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}

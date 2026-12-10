package com.smartguard.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "customers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Customer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(length = 40)
    private String document;

    @Column(length = 160)
    private String email;

    @Column(length = 40)
    private String phone;

    @Column(nullable = false, columnDefinition = "INTEGER")
    private boolean active;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id")
    private Plan plan;

    @Column(length = 500)
    private String notes;

    @Column(name = "telegram_enabled", nullable = false, columnDefinition = "INTEGER")
    @Builder.Default
    private boolean telegramEnabled = false;

    @Column(name = "telegram_chat_ids", length = 500)
    private String telegramChatIds;

    @Column(name = "whatsapp_enabled", nullable = false, columnDefinition = "INTEGER")
    @Builder.Default
    private boolean whatsappEnabled = false;

    @Column(name = "whatsapp_phone", length = 40)
    private String whatsappPhone;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }
}

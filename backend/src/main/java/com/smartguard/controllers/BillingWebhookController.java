package com.smartguard.controllers;

import com.smartguard.services.AuditService;
import com.smartguard.services.BillingService;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Webhook de cobrança (Asaas/Stripe/etc.): marca a fatura como paga por externalRef.
 *
 * <p>Só aceita a chamada se o cabeçalho configurado ({@code BILLING_WEBHOOK_HEADER}, padrão
 * {@code asaas-access-token}) trouxer o token {@code BILLING_WEBHOOK_TOKEN}, comparado em tempo
 * constante. Sem token configurado, o webhook fica desligado (503). Toda chamada vai para a
 * auditoria. Eventos que não são de pagamento confirmado são aceitos (200) e ignorados, para o
 * provedor não reenviar. Marcar uma fatura já paga não muda nada (idempotente).
 */
@RestController
@RequestMapping("/api/billing")
public class BillingWebhookController {

    /** Eventos do Asaas que significam pagamento recebido. [hipótese: conferir na documentação ao integrar] */
    private static final Set<String> PAID_EVENTS = Set.of(
            "PAYMENT_RECEIVED", "PAYMENT_CONFIRMED", "PAYMENT_RECEIVED_IN_CASH"
    );

    private final BillingService billingService;
    private final AuditService auditService;
    private final String headerName;
    private final byte[] expectedToken;

    public BillingWebhookController(
            BillingService billingService,
            AuditService auditService,
            @Value("${smartguard.billing.webhook-header:asaas-access-token}") String headerName,
            @Value("${smartguard.billing.webhook-token:}") String token
    ) {
        this.billingService = billingService;
        this.auditService = auditService;
        this.headerName = headerName;
        this.expectedToken = token == null || token.isBlank() ? null : token.trim().getBytes(StandardCharsets.UTF_8);
    }

    @PostMapping("/webhook")
    public ResponseEntity<?> webhook(@RequestBody Map<String, Object> payload, HttpServletRequest request) {
        String ip = request.getRemoteAddr();
        if (expectedToken == null) {
            auditService.record("BILLING_WEBHOOK_DISABLED", null, "Chamada recusada: BILLING_WEBHOOK_TOKEN não definido", ip);
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("message", "Webhook de cobrança desativado"));
        }
        String received = request.getHeader(headerName);
        if (received == null
                || !MessageDigest.isEqual(expectedToken, received.trim().getBytes(StandardCharsets.UTF_8))) {
            auditService.record("BILLING_WEBHOOK_REJECTED", null, "Token ausente ou inválido", ip);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Não autorizado"));
        }

        Object event = payload.get("event");
        if (event != null && !PAID_EVENTS.contains(String.valueOf(event))) {
            auditService.record("BILLING_WEBHOOK_IGNORED", null, "Evento " + event, ip);
            return ResponseEntity.ok(Map.of("message", "Evento ignorado"));
        }

        Object ref = payload.get("externalRef");
        if (ref == null) {
            ref = payload.get("external_ref");
        }
        if (ref == null && payload.get("payment") instanceof Map<?, ?> payment) {
            ref = payment.get("externalReference");
        }
        if (ref == null) {
            auditService.record("BILLING_WEBHOOK_INVALID", null, "Sem externalRef", ip);
            throw new IllegalArgumentException("externalRef obrigatório");
        }
        auditService.record("BILLING_WEBHOOK_PAID", null, "externalRef " + ref + (event != null ? " · " + event : ""), ip);
        return ResponseEntity.ok(billingService.markPaidByExternalRef(String.valueOf(ref)));
    }
}

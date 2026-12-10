package com.smartguard.controllers;

import com.smartguard.dto.company.InvoiceResponse;
import com.smartguard.services.BillingService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Webhook genérico de cobrança (Asaas/Stripe/etc.) — marca fatura paga por externalRef.
 */
@RestController
@RequestMapping("/api/billing")
@RequiredArgsConstructor
public class BillingWebhookController {

    private final BillingService billingService;

    @PostMapping("/webhook")
    public InvoiceResponse webhook(@RequestBody Map<String, Object> payload) {
        Object ref = payload.get("externalRef");
        if (ref == null) {
            ref = payload.get("external_ref");
        }
        if (ref == null && payload.get("payment") instanceof Map<?, ?> payment) {
            ref = payment.get("externalReference");
        }
        if (ref == null) {
            throw new IllegalArgumentException("externalRef obrigatório");
        }
        return billingService.markPaidByExternalRef(String.valueOf(ref));
    }
}

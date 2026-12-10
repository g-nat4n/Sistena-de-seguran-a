package com.smartguard.services;

import com.smartguard.dto.company.InvoiceResponse;
import com.smartguard.entities.Invoice;
import com.smartguard.entities.Subscription;
import com.smartguard.entities.enums.InvoiceStatus;
import com.smartguard.entities.enums.SubscriptionStatus;
import com.smartguard.exceptions.BusinessException;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.InvoiceRepository;
import com.smartguard.repositories.SubscriptionRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cobrança interna (mensalidades). Provider externo (Asaas/Stripe) via externalRef.
 */
@Service
@RequiredArgsConstructor
public class BillingService {

    private final SubscriptionRepository subscriptionRepository;
    private final InvoiceRepository invoiceRepository;

    @Transactional
    public InvoiceResponse generateInvoice(Long subscriptionId) {
        Subscription sub = subscriptionRepository.findById(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Assinatura não encontrada"));
        if (sub.getStatus() == SubscriptionStatus.CANCELLED) {
            throw new BusinessException("Assinatura cancelada");
        }
        Instant due = sub.getNextDueAt() != null ? sub.getNextDueAt() : Instant.now().plus(7, ChronoUnit.DAYS);
        String externalRef = "SG-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase();
        Invoice invoice = Invoice.builder()
                .subscription(sub)
                .customer(sub.getCustomer())
                .amountCents(sub.getPlan().getMonthlyPriceCents())
                .status(InvoiceStatus.OPEN)
                .dueAt(due)
                .externalRef(externalRef)
                .provider("INTERNAL")
                .notes("Fatura gerada pelo painel cloud")
                .build();
        return toResponse(invoiceRepository.save(invoice));
    }

    @Transactional
    public InvoiceResponse markPaid(Long invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new ResourceNotFoundException("Fatura não encontrada"));
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            // Idempotente: o provedor pode reenviar o mesmo aviso; não estende o vencimento de novo.
            return toResponse(invoice);
        }
        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(Instant.now());
        Subscription sub = invoice.getSubscription();
        sub.setStatus(SubscriptionStatus.ACTIVE);
        sub.setNextDueAt(Instant.now().plus(30, ChronoUnit.DAYS));
        subscriptionRepository.save(sub);
        return toResponse(invoiceRepository.save(invoice));
    }

    @Transactional
    public InvoiceResponse markPaidByExternalRef(String externalRef) {
        Invoice invoice = invoiceRepository.findByExternalRef(externalRef)
                .orElseThrow(() -> new ResourceNotFoundException("Fatura não encontrada: " + externalRef));
        return markPaid(invoice.getId());
    }

    private InvoiceResponse toResponse(Invoice inv) {
        return new InvoiceResponse(
                inv.getId(),
                inv.getSubscription().getId(),
                inv.getCustomer().getId(),
                inv.getCustomer().getName(),
                inv.getAmountCents(),
                inv.getStatus().name(),
                inv.getDueAt(),
                inv.getPaidAt(),
                inv.getExternalRef(),
                inv.getProvider(),
                inv.getNotes()
        );
    }
}

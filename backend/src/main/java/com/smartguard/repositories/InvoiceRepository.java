package com.smartguard.repositories;

import com.smartguard.entities.Invoice;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    List<Invoice> findAllByOrderByDueAtDesc();

    List<Invoice> findByCustomerIdOrderByDueAtDesc(Long customerId);

    Optional<Invoice> findByExternalRef(String externalRef);
}

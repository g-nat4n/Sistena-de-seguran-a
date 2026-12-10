package com.smartguard.repositories;

import com.smartguard.entities.Subscription;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubscriptionRepository extends JpaRepository<Subscription, Long> {
    List<Subscription> findAllByOrderByUpdatedAtDesc();

    List<Subscription> findByCustomerIdOrderByUpdatedAtDesc(Long customerId);

    Optional<Subscription> findFirstByCustomerIdOrderByUpdatedAtDesc(Long customerId);
}

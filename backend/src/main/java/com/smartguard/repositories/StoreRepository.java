package com.smartguard.repositories;

import com.smartguard.entities.Store;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreRepository extends JpaRepository<Store, Long> {
    List<Store> findByCustomerIdOrderByNameAsc(Long customerId);

    long countByCustomerId(Long customerId);
}


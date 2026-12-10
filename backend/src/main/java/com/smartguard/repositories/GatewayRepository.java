package com.smartguard.repositories;

import com.smartguard.entities.Gateway;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GatewayRepository extends JpaRepository<Gateway, Long> {
    List<Gateway> findAllByOrderByNameAsc();

    List<Gateway> findByCustomerIdOrderByNameAsc(Long customerId);

    long countByCustomerId(Long customerId);

    Optional<Gateway> findByDeviceKey(String deviceKey);

    long countByStatus(com.smartguard.entities.enums.GatewayStatus status);
}

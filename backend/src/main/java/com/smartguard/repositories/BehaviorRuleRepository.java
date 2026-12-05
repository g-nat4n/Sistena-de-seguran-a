package com.smartguard.repositories;

import com.smartguard.entities.BehaviorRule;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BehaviorRuleRepository extends JpaRepository<BehaviorRule, Long> {
    List<BehaviorRule> findByStoreIdOrderByLabelAsc(Long storeId);

    Optional<BehaviorRule> findByIdAndStoreId(Long id, Long storeId);

    boolean existsByStoreIdAndCode(Long storeId, String code);
}

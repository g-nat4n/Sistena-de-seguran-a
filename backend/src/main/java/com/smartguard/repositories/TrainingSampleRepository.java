package com.smartguard.repositories;

import com.smartguard.entities.TrainingSample;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingSampleRepository extends JpaRepository<TrainingSample, Long> {
    List<TrainingSample> findByStoreIdOrderByCreatedAtDesc(Long storeId);
}

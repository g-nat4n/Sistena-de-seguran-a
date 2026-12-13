package com.smartguard.repositories;

import com.smartguard.entities.AlertFeedback;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlertFeedbackRepository extends JpaRepository<AlertFeedback, Long> {
    List<AlertFeedback> findByAlertIdOrderByCreatedAtDesc(Long alertId);

    List<AlertFeedback> findByCameraId(Long cameraId);
}

package com.smartguard.repositories;

import com.smartguard.entities.AlertFeedback;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AlertFeedbackRepository extends JpaRepository<AlertFeedback, Long> {
    List<AlertFeedback> findByAlertIdOrderByCreatedAtDesc(Long alertId);

    List<AlertFeedback> findByCameraId(Long cameraId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from AlertFeedback f where f.alert.id = :alertId")
    int deleteByAlertId(@Param("alertId") Long alertId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            delete from AlertFeedback f
            where f.cameraId = :cameraId
               or f.alert.camera.id = :cameraId
            """)
    int deleteByCameraIdRefs(@Param("cameraId") Long cameraId);
}

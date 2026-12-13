package com.smartguard.repositories;

import com.smartguard.entities.AlertEvidence;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AlertEvidenceRepository extends JpaRepository<AlertEvidence, Long> {
    List<AlertEvidence> findByAlertId(Long alertId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from AlertEvidence e where e.alert.id = :alertId")
    int deleteByAlertId(@Param("alertId") Long alertId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from AlertEvidence e where e.alert.camera.id = :cameraId")
    int deleteByCameraId(@Param("cameraId") Long cameraId);
}

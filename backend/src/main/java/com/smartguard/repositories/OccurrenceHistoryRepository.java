package com.smartguard.repositories;

import com.smartguard.entities.OccurrenceHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OccurrenceHistoryRepository extends JpaRepository<OccurrenceHistory, Long> {
    List<OccurrenceHistory> findByAlertIdOrderByChangedAtDesc(Long alertId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from OccurrenceHistory h where h.alert.id = :alertId")
    int deleteByAlertId(@Param("alertId") Long alertId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from OccurrenceHistory h where h.alert.camera.id = :cameraId")
    int deleteByCameraId(@Param("cameraId") Long cameraId);
}

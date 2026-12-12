package com.smartguard.repositories;

import com.smartguard.entities.Alert;
import com.smartguard.entities.enums.AlertStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AlertRepository extends JpaRepository<Alert, Long>, JpaSpecificationExecutor<Alert> {

    Optional<Alert> findByPublicId(String publicId);

    long countByOccurredAtBetween(Instant start, Instant end);

    long countByStatus(AlertStatus status);

    List<Alert> findTop10ByOrderByOccurredAtDesc();

    List<Alert> findAllByOrderByOccurredAtDesc(Pageable pageable);

    List<Alert> findByOccurredAtBetweenOrderByOccurredAtAsc(Instant start, Instant end);

    @Query("""
            SELECT a FROM Alert a
            JOIN FETCH a.camera
            WHERE a.id = :id
            """)
    Optional<Alert> findDetailedById(@Param("id") Long id);

    @Query("""
            SELECT a.type, COUNT(a)
            FROM Alert a
            WHERE a.occurredAt >= :start
            GROUP BY a.type
            ORDER BY COUNT(a) DESC
            """)
    List<Object[]> countGroupedByType(@Param("start") Instant start);

    @Query("""
            SELECT a FROM Alert a
            JOIN FETCH a.camera c
            JOIN FETCH c.store s
            WHERE s.id IN :storeIds
            ORDER BY a.occurredAt DESC
            """)
    List<Alert> findByCameraStoreIdIn(@Param("storeIds") List<Long> storeIds, Pageable pageable);
}

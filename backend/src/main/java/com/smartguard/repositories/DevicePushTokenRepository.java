package com.smartguard.repositories;

import com.smartguard.entities.DevicePushToken;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DevicePushTokenRepository extends JpaRepository<DevicePushToken, Long> {
    Optional<DevicePushToken> findByToken(String token);

    List<DevicePushToken> findAllByOrderByUpdatedAtDesc();

    void deleteByToken(String token);
}

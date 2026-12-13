package com.smartguard.services;

import com.smartguard.dto.company.CompanyAlertResponse;
import com.smartguard.dto.company.GatewayAlertIngestRequest;
import com.smartguard.entities.Alert;
import com.smartguard.entities.AlertEvidence;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Customer;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.OccurrenceHistory;
import com.smartguard.entities.Store;
import com.smartguard.entities.enums.AlertStatus;
import com.smartguard.entities.enums.CameraStatus;
import com.smartguard.entities.enums.CameraType;
import com.smartguard.entities.enums.GatewayStatus;
import com.smartguard.entities.enums.StreamState;
import com.smartguard.exceptions.BusinessException;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.AlertEvidenceRepository;
import com.smartguard.repositories.AlertRepository;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.GatewayRepository;
import com.smartguard.repositories.OccurrenceHistoryRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Recebe alertas do PC da loja (deviceKey) e grava no Postgres da nuvem,
 * re-hospedando evidências em Base64 para o painel conseguir exibir.
 */
@Service
@RequiredArgsConstructor
public class GatewayAlertIngestService {

    private final GatewayRepository gatewayRepository;
    private final CameraRepository cameraRepository;
    private final AlertRepository alertRepository;
    private final AlertEvidenceRepository alertEvidenceRepository;
    private final OccurrenceHistoryRepository occurrenceHistoryRepository;
    private final EvidenceStorageService evidenceStorageService;
    private final AlertLabelMapper alertLabelMapper;

    @Transactional
    public CompanyAlertResponse ingest(GatewayAlertIngestRequest request) {
        Gateway gateway = gatewayRepository.findByDeviceKey(request.deviceKey().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado para esta deviceKey"));

        gateway.setStatus(GatewayStatus.ONLINE);
        gateway.setLastSeenAt(Instant.now());
        gatewayRepository.save(gateway);

        if (request.publicId() != null && !request.publicId().isBlank()) {
            var existing = alertRepository.findByPublicId(request.publicId().trim());
            if (existing.isPresent()) {
                return toResponse(existing.get());
            }
        }

        Camera camera = resolveOrCreateCamera(gateway, request);

        Alert alert = Alert.builder()
                .publicId(blankToNull(request.publicId()) != null
                        ? request.publicId().trim()
                        : nextPublicId())
                .type(request.alertType())
                .priority(request.priority())
                .status(AlertStatus.NEW)
                .description(request.description().trim())
                .occurredAt(Instant.now())
                .simulated(Boolean.TRUE.equals(request.simulated()))
                .camera(camera)
                .build();
        Alert saved = alertRepository.save(alert);

        String clipUrl = storeOrPassthrough(
                request.evidenceClipBase64(),
                request.evidenceClipContentType(),
                ".mp4",
                request.evidenceClipUrl()
        );
        String imageUrl = storeOrPassthrough(
                request.evidenceImageBase64(),
                request.evidenceImageContentType(),
                ".jpg",
                request.evidenceUrl()
        );

        if (clipUrl != null) {
            alertEvidenceRepository.save(AlertEvidence.builder()
                    .alert(saved)
                    .mediaUrl(clipUrl)
                    .mediaType(mediaTypeFor(clipUrl))
                    .caption("Filmagem enviada pelo gateway — " + alertLabelMapper.toLabel(request.alertType()))
                    .build());
        }
        if (imageUrl != null) {
            alertEvidenceRepository.save(AlertEvidence.builder()
                    .alert(saved)
                    .mediaUrl(imageUrl)
                    .mediaType(mediaTypeFor(imageUrl))
                    .caption("Snapshot enviado pelo gateway — " + alertLabelMapper.toLabel(request.alertType()))
                    .build());
        }

        occurrenceHistoryRepository.save(OccurrenceHistory.builder()
                .alert(saved)
                .previousStatus(null)
                .newStatus(AlertStatus.NEW)
                .notes("Alerta recebido do gateway da loja (" + gateway.getName() + ").")
                .build());

        return toResponse(saved);
    }

    private CompanyAlertResponse toResponse(Alert alert) {
        Camera camera = alert.getCamera();
        Store store = camera == null ? null : camera.getStore();
        Customer customer = store == null ? null : store.getCustomer();
        String evidenceUrl = alertEvidenceRepository.findByAlertId(alert.getId()).stream()
                .map(AlertEvidence::getMediaUrl)
                .findFirst()
                .orElse(camera == null ? null : camera.getDemoMediaUrl());
        return new CompanyAlertResponse(
                alert.getId(),
                alert.getPublicId(),
                alert.getType().name(),
                alertLabelMapper.toLabel(alert.getType()),
                alert.getPriority().name(),
                alert.getStatus().name(),
                alert.getDescription(),
                alert.getOccurredAt(),
                camera == null ? null : camera.getId(),
                camera == null ? null : camera.getName(),
                store == null ? null : store.getId(),
                store == null ? null : store.getName(),
                customer == null ? null : customer.getId(),
                evidenceUrl
        );
    }

    private Camera resolveOrCreateCamera(Gateway gateway, GatewayAlertIngestRequest request) {
        String identifier = request.cameraIdentifier().trim();
        Store store = gateway.getStore();
        if (store == null) {
            throw new BusinessException(
                    "Gateway sem loja vinculada — cadastre a loja no painel antes de enviar alertas."
            );
        }

        return cameraRepository.findByIdentifier(identifier)
                .map(existing -> {
                    if (existing.getStore() == null || !store.getId().equals(existing.getStore().getId())) {
                        throw new BusinessException(
                                "Câmera " + identifier + " já existe em outra loja. Use um identificador único."
                        );
                    }
                    existing.setStatus(CameraStatus.ONLINE);
                    existing.setLastSeenAt(Instant.now());
                    return cameraRepository.save(existing);
                })
                .orElseGet(() -> cameraRepository.save(Camera.builder()
                        .name(blankToNull(request.cameraName()) != null
                                ? request.cameraName().trim()
                                : identifier)
                        .identifier(identifier)
                        .location(blankToNull(request.cameraLocation()) != null
                                ? request.cameraLocation().trim()
                                : "Loja")
                        .type(CameraType.BULLET)
                        .status(CameraStatus.ONLINE)
                        .streamState(StreamState.IDLE)
                        .lastSeenAt(Instant.now())
                        .store(store)
                        .description("Criada automaticamente via alerta do gateway")
                        .build()));
    }

    private String storeOrPassthrough(String base64, String contentType, String fallbackExt, String url) {
        if (base64 != null && !base64.isBlank()) {
            try {
                return evidenceStorageService.storeBase64(base64, contentType, fallbackExt).url();
            } catch (BusinessException ignored) {
                // tenta URL
            }
        }
        if (url == null || url.isBlank()) {
            return null;
        }
        String trimmed = url.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.contains("localhost")
                || lower.contains("127.0.0.1")
                || lower.contains("192.168.")
                || lower.matches("(?i)https?://10\\..*")
                || lower.startsWith("http://172.")) {
            return null;
        }
        return trimmed;
    }

    private String nextPublicId() {
        String year = String.valueOf(LocalDate.now(ZoneOffset.UTC).getYear());
        long seq = alertRepository.count() + 1;
        return String.format("ALT-%s-%04d", year, seq);
    }

    private static String mediaTypeFor(String evidenceUrl) {
        String lower = evidenceUrl.toLowerCase(Locale.ROOT);
        if (lower.contains(".webm") || lower.contains(".mp4") || lower.contains("video/")) {
            return "video";
        }
        return "image";
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

package com.smartguard.services;

import com.smartguard.dto.settings.DetectionConfigItem;
import com.smartguard.dto.settings.DetectionConfigUpdateRequest;
import com.smartguard.dto.settings.StoreSettingsResponse;
import com.smartguard.entities.DetectionConfiguration;
import com.smartguard.entities.Store;
import com.smartguard.entities.enums.AlertPriority;
import com.smartguard.entities.enums.AlertType;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.DetectionConfigurationRepository;
import com.smartguard.repositories.StoreRepository;
import java.util.EnumSet;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SettingsService {

    private final StoreRepository storeRepository;
    private final DetectionConfigurationRepository detectionConfigurationRepository;
    private final AlertLabelMapper alertLabelMapper;

    @Transactional
    public StoreSettingsResponse getStoreSettings() {
        Store store = requireStore();
        ensureCatalogConfigs(store);
        return toResponse(store);
    }

    @Transactional
    public DetectionConfigItem updateDetectionConfig(Long id, DetectionConfigUpdateRequest request) {
        Store store = requireStore();
        ensureCatalogConfigs(store);
        DetectionConfiguration cfg = detectionConfigurationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Configuração não encontrada: " + id));
        if (!cfg.getStore().getId().equals(store.getId())) {
            throw new ResourceNotFoundException("Configuração não encontrada: " + id);
        }
        cfg.setDefaultPriority(request.defaultPriority());
        cfg.setEnabled(Boolean.TRUE.equals(request.enabled()));
        cfg.setMonitoringArea(blankToNull(request.monitoringArea()));
        cfg.setNotes(blankToNull(request.notes()));
        cfg.setParamsJson(blankToNull(request.paramsJson()));
        return toItem(detectionConfigurationRepository.save(cfg));
    }

    private StoreSettingsResponse toResponse(Store store) {
        var configs = detectionConfigurationRepository.findByStoreId(store.getId()).stream()
                .map(this::toItem)
                .toList();
        return new StoreSettingsResponse(
                store.getId(),
                store.getName(),
                store.getAddress(),
                store.getPhone(),
                store.getBusinessHoursStart(),
                store.getBusinessHoursEnd(),
                configs
        );
    }

    private DetectionConfigItem toItem(DetectionConfiguration cfg) {
        return new DetectionConfigItem(
                cfg.getId(),
                cfg.getAlertType().name(),
                alertLabelMapper.toLabel(cfg.getAlertType()),
                cfg.getDefaultPriority().name(),
                cfg.isEnabled(),
                cfg.getMonitoringArea(),
                cfg.getNotes(),
                cfg.getParamsJson()
        );
    }

    private void ensureCatalogConfigs(Store store) {
        Set<AlertType> existing = detectionConfigurationRepository.findByStoreId(store.getId()).stream()
                .map(DetectionConfiguration::getAlertType)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(AlertType.class)));

        for (AlertType type : AlertType.values()) {
            if (existing.contains(type)) {
                continue;
            }
            detectionConfigurationRepository.save(DetectionConfiguration.builder()
                    .store(store)
                    .alertType(type)
                    .defaultPriority(defaultPriority(type))
                    // PERSON_PASSING é ruidoso em loja; CUSTOM fica off até configurar regra.
                    .enabled(type != AlertType.CUSTOM_BEHAVIOR && type != AlertType.PERSON_PASSING)
                    .monitoringArea("Toda a loja")
                    .notes("Catálogo automático — " + alertLabelMapper.toLabel(type))
                    .build());
        }
    }

    private Store requireStore() {
        return storeRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Loja não encontrada"));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    static AlertPriority defaultPriority(AlertType type) {
        return switch (type) {
            case RESTRICTED_AREA_ENTRY -> AlertPriority.CRITICAL;
            case POSSIBLE_CONCEALMENT, AFTER_HOURS_MOVEMENT, LINE_CROSSING, POSSIBLE_PICKUP, ABANDONED_OBJECT ->
                    AlertPriority.HIGH;
            case SUSPICIOUS_MOVEMENT, UNUSUAL_DWELL, POSSIBLE_CARRYING, POSSIBLE_CROUCH, RAPID_MOVEMENT,
                 GROUP_LOITERING, CUSTOM_BEHAVIOR -> AlertPriority.MEDIUM;
            case PERSON_PASSING -> AlertPriority.LOW;
        };
    }
}

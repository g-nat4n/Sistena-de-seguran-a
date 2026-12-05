package com.smartguard.services;

import com.smartguard.dto.settings.TrainingSampleResponse;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Store;
import com.smartguard.entities.TrainingSample;
import com.smartguard.entities.enums.AlertType;
import com.smartguard.entities.enums.TrainingVerdict;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.StoreRepository;
import com.smartguard.repositories.TrainingSampleRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class TrainingSampleService {

    private final TrainingSampleRepository trainingSampleRepository;
    private final StoreRepository storeRepository;
    private final CameraRepository cameraRepository;
    private final EvidenceStorageService evidenceStorageService;
    private final AlertLabelMapper alertLabelMapper;

    @Transactional(readOnly = true)
    public List<TrainingSampleResponse> list() {
        Store store = requireStore();
        return trainingSampleRepository.findByStoreIdOrderByCreatedAtDesc(store.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public TrainingSampleResponse upload(
            MultipartFile file,
            String alertTypeRaw,
            String label,
            String verdictRaw,
            Long cameraId,
            String notes
    ) {
        Store store = requireStore();
        AlertType alertType = AlertType.valueOf(alertTypeRaw.trim().toUpperCase(Locale.ROOT));
        TrainingVerdict verdict = TrainingVerdict.valueOf(verdictRaw.trim().toUpperCase(Locale.ROOT));
        var stored = evidenceStorageService.store(file);
        Camera camera = null;
        if (cameraId != null) {
            camera = cameraRepository.findById(cameraId)
                    .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada: " + cameraId));
        }
        TrainingSample sample = TrainingSample.builder()
                .store(store)
                .camera(camera)
                .alertType(alertType)
                .label(label == null || label.isBlank() ? alertLabelMapper.toLabel(alertType) : label.trim())
                .verdict(verdict)
                .mediaUrl(stored.url())
                .notes(notes == null || notes.isBlank() ? null : notes.trim())
                .build();
        return toResponse(trainingSampleRepository.save(sample));
    }

    @Transactional
    public void delete(Long id) {
        Store store = requireStore();
        TrainingSample sample = trainingSampleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Amostra não encontrada: " + id));
        if (!sample.getStore().getId().equals(store.getId())) {
            throw new ResourceNotFoundException("Amostra não encontrada: " + id);
        }
        trainingSampleRepository.delete(sample);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> accuracyHints() {
        Store store = requireStore();
        var samples = trainingSampleRepository.findByStoreIdOrderByCreatedAtDesc(store.getId());
        long positive = samples.stream().filter(s -> s.getVerdict() == TrainingVerdict.POSITIVE).count();
        long negative = samples.stream().filter(s -> s.getVerdict() == TrainingVerdict.NEGATIVE).count();
        // Quanto mais negativos (exemplos de falso), mais exigente o Vision deve ser
        double minConfidence = 0.55;
        if (negative >= 5) {
            minConfidence = 0.65;
        }
        if (negative >= 15) {
            minConfidence = 0.72;
        }
        if (positive >= 20 && negative < 5) {
            minConfidence = 0.52;
        }
        return Map.of(
                "sampleCount", samples.size(),
                "positiveCount", positive,
                "negativeCount", negative,
                "suggestedMinConfidence", minConfidence
        );
    }

    private Store requireStore() {
        return storeRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Loja não encontrada"));
    }

    private TrainingSampleResponse toResponse(TrainingSample sample) {
        Camera camera = sample.getCamera();
        return new TrainingSampleResponse(
                sample.getId(),
                sample.getAlertType().name(),
                alertLabelMapper.toLabel(sample.getAlertType()),
                sample.getLabel(),
                sample.getVerdict().name(),
                sample.getMediaUrl(),
                camera == null ? null : camera.getId(),
                camera == null ? null : camera.getName(),
                sample.getNotes(),
                sample.getCreatedAt()
        );
    }
}

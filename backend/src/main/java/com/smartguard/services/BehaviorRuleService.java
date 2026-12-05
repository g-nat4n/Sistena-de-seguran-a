package com.smartguard.services;

import com.smartguard.dto.settings.BehaviorRuleRequest;
import com.smartguard.dto.settings.BehaviorRuleResponse;
import com.smartguard.entities.BehaviorRule;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Store;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.BehaviorRuleRepository;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.StoreRepository;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class BehaviorRuleService {

    private final BehaviorRuleRepository behaviorRuleRepository;
    private final StoreRepository storeRepository;
    private final CameraRepository cameraRepository;
    private final AlertLabelMapper alertLabelMapper;

    @Transactional(readOnly = true)
    public List<BehaviorRuleResponse> list() {
        Store store = requireStore();
        return behaviorRuleRepository.findByStoreIdOrderByLabelAsc(store.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public BehaviorRuleResponse create(BehaviorRuleRequest request) {
        Store store = requireStore();
        String codeSource = request.code() == null || request.code().isBlank() ? request.label() : request.code();
        String code = normalizeCode(codeSource);
        if (behaviorRuleRepository.existsByStoreIdAndCode(store.getId(), code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe regra com código " + code);
        }
        BehaviorRule rule = BehaviorRule.builder()
                .store(store)
                .camera(resolveCamera(request.cameraId()))
                .code(code)
                .label(request.label().trim())
                .baseType(request.baseType())
                .priority(request.priority())
                .enabled(Boolean.TRUE.equals(request.enabled()))
                .paramsJson(blankToNull(request.paramsJson()))
                .notes(blankToNull(request.notes()))
                .build();
        return toResponse(behaviorRuleRepository.save(rule));
    }

    @Transactional
    public BehaviorRuleResponse update(Long id, BehaviorRuleRequest request) {
        Store store = requireStore();
        BehaviorRule rule = behaviorRuleRepository.findByIdAndStoreId(id, store.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Regra não encontrada: " + id));

        String codeSource = request.code() == null || request.code().isBlank() ? request.label() : request.code();
        String code = normalizeCode(codeSource);
        if (!rule.getCode().equals(code) && behaviorRuleRepository.existsByStoreIdAndCode(store.getId(), code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe regra com código " + code);
        }

        rule.setCode(code);
        rule.setLabel(request.label().trim());
        rule.setBaseType(request.baseType());
        rule.setPriority(request.priority());
        rule.setEnabled(Boolean.TRUE.equals(request.enabled()));
        rule.setCamera(resolveCamera(request.cameraId()));
        rule.setParamsJson(blankToNull(request.paramsJson()));
        rule.setNotes(blankToNull(request.notes()));
        return toResponse(behaviorRuleRepository.save(rule));
    }

    @Transactional
    public void delete(Long id) {
        Store store = requireStore();
        BehaviorRule rule = behaviorRuleRepository.findByIdAndStoreId(id, store.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Regra não encontrada: " + id));
        behaviorRuleRepository.delete(rule);
    }

    private Store requireStore() {
        return storeRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Loja não encontrada"));
    }

    private Camera resolveCamera(Long cameraId) {
        if (cameraId == null) {
            return null;
        }
        return cameraRepository.findById(cameraId)
                .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada: " + cameraId));
    }

    private static String normalizeCode(String code) {
        if (code == null || code.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um nome/código para a regra");
        }
        String normalized = code.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_]", "_");
        if (normalized.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Código da regra inválido");
        }
        return normalized;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private BehaviorRuleResponse toResponse(BehaviorRule rule) {
        Camera camera = rule.getCamera();
        return new BehaviorRuleResponse(
                rule.getId(),
                rule.getCode(),
                rule.getLabel(),
                rule.getBaseType().name(),
                alertLabelMapper.toLabel(rule.getBaseType()),
                rule.getPriority().name(),
                rule.isEnabled(),
                camera == null ? null : camera.getId(),
                camera == null ? null : camera.getName(),
                rule.getParamsJson(),
                rule.getNotes(),
                rule.getUpdatedAt()
        );
    }
}

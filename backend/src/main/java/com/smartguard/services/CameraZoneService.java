package com.smartguard.services;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartguard.dto.camera.CameraZonesRequest;
import com.smartguard.dto.camera.CameraZonesResponse;
import com.smartguard.entities.Camera;
import com.smartguard.entities.CameraZone;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.CameraZoneRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CameraZoneService {

    private static final String EMPTY_ZONES = "{\"lines\":[],\"polygons\":[],\"shelves\":[]}";
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private final CameraRepository cameraRepository;
    private final CameraZoneRepository cameraZoneRepository;

    public CameraZoneService(CameraRepository cameraRepository, CameraZoneRepository cameraZoneRepository) {
        this.cameraRepository = cameraRepository;
        this.cameraZoneRepository = cameraZoneRepository;
    }

    @Transactional(readOnly = true)
    public CameraZonesResponse get(Long cameraId) {
        ensureCamera(cameraId);
        return cameraZoneRepository.findById(cameraId)
                .map(this::toResponse)
                .orElse(new CameraZonesResponse(cameraId, EMPTY_ZONES, null));
    }

    @Transactional
    public CameraZonesResponse save(Long cameraId, CameraZonesRequest request) {
        Camera camera = ensureCamera(cameraId);
        String normalized = validateAndNormalize(request.zonesJson());

        CameraZone zone = cameraZoneRepository.findById(cameraId).orElseGet(() ->
                CameraZone.builder().camera(camera).build());
        zone.setCamera(camera);
        zone.setZonesJson(normalized);
        return toResponse(cameraZoneRepository.save(zone));
    }

    private Camera ensureCamera(Long cameraId) {
        return cameraRepository.findById(cameraId)
                .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada: " + cameraId));
    }

    private String validateAndNormalize(String raw) {
        try {
            JsonNode root = OBJECT_MAPPER.readTree(raw);
            if (!root.isObject()) {
                throw new IllegalArgumentException("zonesJson deve ser um objeto");
            }
            return OBJECT_MAPPER.writeValueAsString(root);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "JSON de zonas inválido: " + ex.getMessage());
        }
    }

    private CameraZonesResponse toResponse(CameraZone zone) {
        return new CameraZonesResponse(zone.getCameraId(), zone.getZonesJson(), zone.getUpdatedAt());
    }
}

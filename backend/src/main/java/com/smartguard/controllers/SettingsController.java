package com.smartguard.controllers;

import com.smartguard.dto.settings.BehaviorRuleRequest;
import com.smartguard.dto.settings.BehaviorRuleResponse;
import com.smartguard.dto.settings.DetectionConfigItem;
import com.smartguard.dto.settings.DetectionConfigUpdateRequest;
import com.smartguard.dto.settings.NotificationSettingsRequest;
import com.smartguard.dto.settings.NotificationSettingsResponse;
import com.smartguard.dto.settings.RegistrationSettingsRequest;
import com.smartguard.dto.settings.StoreSettingsResponse;
import com.smartguard.entities.enums.AlertPriority;
import com.smartguard.services.AlertNotifyService;
import com.smartguard.services.AppSettingsService;
import com.smartguard.services.AuditService;
import com.smartguard.dto.settings.TrainingSampleResponse;
import com.smartguard.services.BehaviorRuleService;
import com.smartguard.services.SettingsService;
import com.smartguard.services.TrainingSampleService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class SettingsController {

    private final SettingsService settingsService;
    private final BehaviorRuleService behaviorRuleService;
    private final TrainingSampleService trainingSampleService;
    private final AppSettingsService appSettingsService;
    private final AlertNotifyService alertNotifyService;
    private final AuditService auditService;

    @GetMapping("/store")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public StoreSettingsResponse storeSettings() {
        return settingsService.getStoreSettings();
    }

    @PutMapping("/detection/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public DetectionConfigItem updateDetection(
            @PathVariable Long id,
            @Valid @RequestBody DetectionConfigUpdateRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        DetectionConfigItem saved = settingsService.updateDetectionConfig(id, request);
        auditService.record(
                "DETECTION_CONFIG_UPDATED",
                principal.getUsername(),
                saved.alertType() + " enabled=" + saved.enabled(),
                http.getRemoteAddr()
        );
        return saved;
    }

    @GetMapping("/behavior-rules")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<BehaviorRuleResponse> behaviorRules() {
        return behaviorRuleService.list();
    }

    @PostMapping("/behavior-rules")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public BehaviorRuleResponse createBehaviorRule(
            @Valid @RequestBody BehaviorRuleRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        BehaviorRuleResponse created = behaviorRuleService.create(request);
        auditService.record(
                "BEHAVIOR_RULE_CREATED",
                principal.getUsername(),
                created.code(),
                http.getRemoteAddr()
        );
        return created;
    }

    @PutMapping("/behavior-rules/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public BehaviorRuleResponse updateBehaviorRule(
            @PathVariable Long id,
            @Valid @RequestBody BehaviorRuleRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        BehaviorRuleResponse updated = behaviorRuleService.update(id, request);
        auditService.record(
                "BEHAVIOR_RULE_UPDATED",
                principal.getUsername(),
                updated.code(),
                http.getRemoteAddr()
        );
        return updated;
    }

    @DeleteMapping("/behavior-rules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public void deleteBehaviorRule(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        behaviorRuleService.delete(id);
        auditService.record(
                "BEHAVIOR_RULE_DELETED",
                principal.getUsername(),
                "id=" + id,
                http.getRemoteAddr()
        );
    }

    @GetMapping("/training-samples")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<TrainingSampleResponse> trainingSamples() {
        return trainingSampleService.list();
    }

    @PostMapping(value = "/training-samples", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TrainingSampleResponse uploadTrainingSample(
            @RequestPart("file") MultipartFile file,
            @RequestParam String alertType,
            @RequestParam(defaultValue = "POSITIVE") String verdict,
            @RequestParam(required = false) String label,
            @RequestParam(required = false) Long cameraId,
            @RequestParam(required = false) String notes,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        TrainingSampleResponse created = trainingSampleService.upload(
                file, alertType, label, verdict, cameraId, notes
        );
        auditService.record(
                "TRAINING_SAMPLE_UPLOADED",
                principal.getUsername(),
                created.alertType() + " " + created.verdict(),
                http.getRemoteAddr()
        );
        return created;
    }

    @DeleteMapping("/training-samples/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public void deleteTrainingSample(@PathVariable Long id) {
        trainingSampleService.delete(id);
    }

    @GetMapping("/registration")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> registrationStatus() {
        return Map.of("open", appSettingsService.isRegistrationOpen());
    }

    @PutMapping("/registration")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> updateRegistration(
            @Valid @RequestBody RegistrationSettingsRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        appSettingsService.setRegistrationOpen(Boolean.TRUE.equals(request.open()));
        auditService.record(
                "REGISTRATION_TOGGLED",
                principal.getUsername(),
                "registration_open=" + request.open(),
                http.getRemoteAddr()
        );
        return Map.of("open", appSettingsService.isRegistrationOpen());
    }

    @GetMapping("/notifications")
    @PreAuthorize("hasRole('ADMIN')")
    public NotificationSettingsResponse notificationSettings() {
        return appSettingsService.getNotificationSettings();
    }

    @PutMapping("/notifications")
    @PreAuthorize("hasRole('ADMIN')")
    public NotificationSettingsResponse updateNotifications(
            @Valid @RequestBody NotificationSettingsRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest http
    ) {
        NotificationSettingsResponse saved = appSettingsService.saveNotificationSettings(request);
        auditService.record(
                "NOTIFY_SETTINGS_UPDATED",
                principal.getUsername(),
                "telegram=" + saved.telegramEnabled() + " email=" + saved.emailEnabled()
                        + " min=" + saved.minPriority(),
                http.getRemoteAddr()
        );
        return saved;
    }

    @PostMapping("/notifications/test")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> testNotifications(@AuthenticationPrincipal UserDetails principal, HttpServletRequest http) {
        List<String> results = alertNotifyService.sendTest(AlertPriority.HIGH);
        auditService.record(
                "NOTIFY_TEST",
                principal.getUsername(),
                String.join(" | ", results),
                http.getRemoteAddr()
        );
        return Map.of("ok", true, "results", results);
    }
}

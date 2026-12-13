package com.smartguard.services;

import com.smartguard.dto.auth.UserResponse;
import com.smartguard.dto.alert.UpdateAlertStatusRequest;
import com.smartguard.dto.company.CompanyAlertResponse;
import com.smartguard.dto.company.CompanyBehaviorRuleRequest;
import com.smartguard.dto.company.CompanyBehaviorRuleResponse;
import com.smartguard.dto.company.CompanyCameraRequest;
import com.smartguard.dto.company.CompanyCameraResponse;
import com.smartguard.dto.company.CustomerNotifyRequest;
import com.smartguard.dto.company.CustomerNotifyResponse;
import com.smartguard.dto.company.CustomerUserRequest;
import com.smartguard.dto.company.GatewayHeartbeatRequest;
import com.smartguard.dto.company.GatewayResponse;
import com.smartguard.dto.company.InvoiceResponse;
import com.smartguard.dto.company.MonitoringItemResponse;
import com.smartguard.dto.company.SubscriptionRequest;
import com.smartguard.dto.company.SubscriptionResponse;
import com.smartguard.entities.Alert;
import com.smartguard.entities.AlertEvidence;
import com.smartguard.entities.BehaviorRule;
import com.smartguard.entities.Camera;
import com.smartguard.entities.Customer;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.Invoice;
import com.smartguard.entities.Plan;
import com.smartguard.entities.Role;
import com.smartguard.entities.Store;
import com.smartguard.entities.Subscription;
import com.smartguard.entities.User;
import com.smartguard.entities.enums.AlertPriority;
import com.smartguard.entities.enums.AlertStatus;
import com.smartguard.entities.enums.AlertType;
import com.smartguard.entities.enums.CameraStatus;
import com.smartguard.entities.enums.GatewayStatus;
import com.smartguard.entities.enums.InvoiceStatus;
import com.smartguard.entities.enums.StreamState;
import com.smartguard.entities.enums.SubscriptionStatus;
import com.smartguard.exceptions.BusinessException;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.AlertEvidenceRepository;
import com.smartguard.repositories.AlertFeedbackRepository;
import com.smartguard.repositories.AlertRepository;
import com.smartguard.repositories.AlertSpecifications;
import com.smartguard.repositories.BehaviorRuleRepository;
import com.smartguard.repositories.OccurrenceHistoryRepository;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.CustomerRepository;
import com.smartguard.repositories.GatewayRepository;
import com.smartguard.repositories.InvoiceRepository;
import com.smartguard.repositories.PlanRepository;
import com.smartguard.repositories.RoleRepository;
import com.smartguard.repositories.StoreRepository;
import com.smartguard.repositories.SubscriptionRepository;
import com.smartguard.repositories.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CompanyOpsService {

    private final CustomerRepository customerRepository;
    private final StoreRepository storeRepository;
    private final CameraRepository cameraRepository;
    private final GatewayRepository gatewayRepository;
    private final AlertRepository alertRepository;
    private final AlertEvidenceRepository alertEvidenceRepository;
    private final AlertFeedbackRepository alertFeedbackRepository;
    private final OccurrenceHistoryRepository occurrenceHistoryRepository;
    private final BehaviorRuleRepository behaviorRuleRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final InvoiceRepository invoiceRepository;
    private final PlanRepository planRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AlertLabelMapper alertLabelMapper;
    private final BillingService billingService;
    private final AlertService alertService;
    private final EvidenceStorageService evidenceStorageService;

    @Transactional(readOnly = true)
    public List<CompanyCameraResponse> listCameras(Long customerId) {
        List<Long> storeIds = resolveStoreIds(customerId);
        if (storeIds.isEmpty()) {
            return List.of();
        }
        return cameraRepository.findByStoreIdInOrderByNameAsc(storeIds).stream()
                .map(this::toCamera)
                .toList();
    }

    @Transactional(readOnly = true)
    public CompanyCameraResponse getCamera(Long cameraId) {
        Camera camera = cameraRepository.findById(cameraId)
                .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada"));
        if (camera.getStore() != null) {
            requireAccessibleStore(camera.getStore().getId());
        }
        return toCamera(camera);
    }

    @Transactional
    public CompanyCameraResponse createCamera(CompanyCameraRequest request) {
        Store store = requireAccessibleStore(request.storeId());
        cameraRepository.findByIdentifier(request.identifier().trim()).ifPresent(existing -> {
            throw new BusinessException("Já existe câmera com identificação: " + request.identifier());
        });
        Camera camera = Camera.builder()
                .name(request.name().trim())
                .identifier(request.identifier().trim())
                .location(request.location().trim())
                .type(request.type())
                .description(blankToNull(request.description()))
                .status(request.status())
                .demoMediaUrl(blankToNull(request.demoMediaUrl()))
                .streamState(StreamState.IDLE)
                .store(store)
                .build();
        return toCamera(cameraRepository.save(camera));
    }

    @Transactional(readOnly = true)
    public List<MonitoringItemResponse> monitoring(Long customerId) {
        List<MonitoringItemResponse> items = new ArrayList<>();
        for (CompanyCameraResponse cam : listCameras(customerId)) {
            items.add(new MonitoringItemResponse(
                    "CAMERA",
                    cam.id(),
                    cam.name(),
                    cam.customerId(),
                    cam.customerName(),
                    cam.storeId(),
                    cam.storeName(),
                    cam.status(),
                    cam.lastSeenAt(),
                    cam.snapshotUrl() != null ? cam.snapshotUrl() : cam.demoMediaUrl()
            ));
        }
        List<Gateway> gateways = customerId == null
                ? gatewayRepository.findAllByOrderByNameAsc()
                : gatewayRepository.findByCustomerIdOrderByNameAsc(requireCustomerScope(customerId));
        for (Gateway g : gateways) {
            assertCustomerAccess(g.getCustomer().getId());
            Store store = g.getStore();
            items.add(new MonitoringItemResponse(
                    "GATEWAY",
                    g.getId(),
                    g.getName(),
                    g.getCustomer().getId(),
                    g.getCustomer().getName(),
                    store == null ? null : store.getId(),
                    store == null ? null : store.getName(),
                    GatewayPresence.effectiveStatus(g),
                    g.getLastSeenAt(),
                    g.getSnapshotUrl()
            ));
        }
        return items;
    }

    @Transactional(readOnly = true)
    public List<CompanyAlertResponse> listAlerts(Long customerId, int limit) {
        return searchAlerts(customerId, null, null, null, null, null, null, null, limit);
    }

    @Transactional(readOnly = true)
    public List<CompanyAlertResponse> searchAlerts(
            Long customerId,
            AlertType type,
            AlertPriority priority,
            AlertStatus status,
            Long cameraId,
            Instant from,
            Instant to,
            String search,
            int limit
    ) {
        List<Long> storeIds = resolveStoreIds(customerId);
        if (storeIds.isEmpty()) {
            return List.of();
        }
        Set<Long> allowed = new HashSet<>(storeIds);
        int size = Math.min(Math.max(limit, 1), 500);
        String normalizedSearch = search == null || search.isBlank() ? null : search.trim();
        return alertRepository.findAll(
                        AlertSpecifications.withFilters(type, priority, status, cameraId, from, to, normalizedSearch),
                        Sort.by(Sort.Direction.DESC, "occurredAt")
                ).stream()
                .filter(a -> a.getCamera() != null
                        && a.getCamera().getStore() != null
                        && allowed.contains(a.getCamera().getStore().getId()))
                .limit(size)
                .map(this::toAlert)
                .toList();
    }

    @Transactional(readOnly = true)
    public CompanyAlertResponse getAlert(Long alertId) {
        return toAlert(requireAccessibleAlert(alertId));
    }

    @Transactional
    public CompanyAlertResponse updateAlertStatus(Long alertId, UpdateAlertStatusRequest request) {
        requireAccessibleAlert(alertId);
        alertService.updateStatus(alertId, request);
        return getAlert(alertId);
    }

    @Transactional
    public void deleteAlert(Long alertId) {
        requireAccessibleAlert(alertId);
        alertService.delete(alertId);
    }

    @Transactional
    public CompanyCameraResponse updateCamera(Long cameraId, CompanyCameraRequest request) {
        Camera camera = cameraRepository.findById(cameraId)
                .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada"));
        if (camera.getStore() != null) {
            requireAccessibleStore(camera.getStore().getId());
        }
        Store store = requireAccessibleStore(request.storeId());
        if (!request.identifier().trim().equalsIgnoreCase(camera.getIdentifier())) {
            cameraRepository.findByIdentifier(request.identifier().trim()).ifPresent(existing -> {
                if (!existing.getId().equals(cameraId)) {
                    throw new BusinessException("Já existe câmera com identificação: " + request.identifier());
                }
            });
        }
        camera.setStore(store);
        camera.setName(request.name().trim());
        camera.setIdentifier(request.identifier().trim());
        camera.setLocation(request.location().trim());
        camera.setType(request.type());
        camera.setDescription(blankToNull(request.description()));
        camera.setStatus(request.status());
        camera.setDemoMediaUrl(blankToNull(request.demoMediaUrl()));
        return toCamera(cameraRepository.save(camera));
    }

    @Transactional
    public void deleteCamera(Long cameraId) {
        Camera camera = cameraRepository.findById(cameraId)
                .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada"));
        if (camera.getStore() != null) {
            requireAccessibleStore(camera.getStore().getId());
        }
        // Limpa arquivos de evidência em disco antes dos deletes em lote
        for (Long alertId : alertRepository.findIdsByCameraId(cameraId)) {
            for (var evidence : alertEvidenceRepository.findByAlertId(alertId)) {
                evidenceStorageService.deleteIfPresent(evidence.getMediaUrl());
            }
        }
        if (camera.getSnapshotUrl() != null) {
            evidenceStorageService.deleteIfPresent(camera.getSnapshotUrl());
        }
        // Ordem: filhos → alertas → câmera (JPQL bulk + clearAutomatically)
        alertEvidenceRepository.deleteByCameraId(cameraId);
        alertFeedbackRepository.deleteByCameraIdRefs(cameraId);
        occurrenceHistoryRepository.deleteByCameraId(cameraId);
        alertRepository.deleteByCameraId(cameraId);
        cameraRepository.deleteById(cameraId);
    }

    private Alert requireAccessibleAlert(Long alertId) {
        Alert alert = alertRepository.findDetailedById(alertId)
                .orElseThrow(() -> new ResourceNotFoundException("Alerta não encontrado"));
        if (alert.getCamera() == null || alert.getCamera().getStore() == null) {
            throw new BusinessException("Alerta sem loja associada");
        }
        requireAccessibleStore(alert.getCamera().getStore().getId());
        return alert;
    }

    @Transactional(readOnly = true)
    public List<CompanyBehaviorRuleResponse> listRules(Long storeId) {
        Store store = requireAccessibleStore(storeId);
        return behaviorRuleRepository.findByStoreIdOrderByLabelAsc(store.getId()).stream()
                .map(this::toRule)
                .toList();
    }

    @Transactional
    public CompanyBehaviorRuleResponse createRule(CompanyBehaviorRuleRequest request) {
        Store store = requireAccessibleStore(request.storeId());
        String codeSource = request.code() == null || request.code().isBlank() ? request.label() : request.code();
        String code = normalizeCode(codeSource);
        if (behaviorRuleRepository.existsByStoreIdAndCode(store.getId(), code)) {
            throw new BusinessException("Já existe regra com código " + code);
        }
        Camera camera = null;
        if (request.cameraId() != null) {
            camera = cameraRepository.findById(request.cameraId())
                    .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada"));
            if (!camera.getStore().getId().equals(store.getId())) {
                throw new BusinessException("Câmera não pertence à loja");
            }
        }
        BehaviorRule rule = BehaviorRule.builder()
                .store(store)
                .camera(camera)
                .code(code)
                .label(request.label().trim())
                .baseType(request.baseType())
                .priority(request.priority())
                .enabled(Boolean.TRUE.equals(request.enabled()))
                .paramsJson(blankToNull(request.paramsJson()))
                .notes(blankToNull(request.notes()))
                .build();
        return toRule(behaviorRuleRepository.save(rule));
    }

    @Transactional
    public CompanyBehaviorRuleResponse updateRule(Long id, CompanyBehaviorRuleRequest request) {
        Store store = requireAccessibleStore(request.storeId());
        BehaviorRule rule = behaviorRuleRepository.findByIdAndStoreId(id, store.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Regra não encontrada: " + id));
        rule.setLabel(request.label().trim());
        rule.setBaseType(request.baseType());
        rule.setPriority(request.priority());
        rule.setEnabled(Boolean.TRUE.equals(request.enabled()));
        rule.setParamsJson(blankToNull(request.paramsJson()));
        rule.setNotes(blankToNull(request.notes()));
        if (request.cameraId() != null) {
            Camera camera = cameraRepository.findById(request.cameraId())
                    .orElseThrow(() -> new ResourceNotFoundException("Câmera não encontrada"));
            rule.setCamera(camera);
        } else {
            rule.setCamera(null);
        }
        return toRule(behaviorRuleRepository.save(rule));
    }

    @Transactional(readOnly = true)
    public List<SubscriptionResponse> listSubscriptions(Long customerId) {
        List<Subscription> list = customerId == null
                ? subscriptionRepository.findAllByOrderByUpdatedAtDesc()
                : subscriptionRepository.findByCustomerIdOrderByUpdatedAtDesc(requireCustomerScope(customerId));
        return list.stream().filter(s -> {
            assertCustomerAccess(s.getCustomer().getId());
            return true;
        }).map(this::toSubscription).toList();
    }

    @Transactional
    public SubscriptionResponse createSubscription(SubscriptionRequest request) {
        assertOperator();
        Customer customer = customerRepository.findById(request.customerId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado"));
        Plan plan = planRepository.findById(request.planId())
                .orElseThrow(() -> new ResourceNotFoundException("Plano não encontrado"));
        Subscription sub = Subscription.builder()
                .customer(customer)
                .plan(plan)
                .status(request.status())
                .startedAt(Instant.now())
                .nextDueAt(request.nextDueAt() != null ? request.nextDueAt() : Instant.now().plus(30, ChronoUnit.DAYS))
                .notes(blankToNull(request.notes()))
                .build();
        if (request.status() == SubscriptionStatus.CANCELLED) {
            sub.setCanceledAt(Instant.now());
        }
        customer.setPlan(plan);
        customerRepository.save(customer);
        return toSubscription(subscriptionRepository.save(sub));
    }

    @Transactional
    public SubscriptionResponse updateSubscriptionStatus(Long id, SubscriptionStatus status) {
        assertOperator();
        Subscription sub = subscriptionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Assinatura não encontrada"));
        sub.setStatus(status);
        if (status == SubscriptionStatus.CANCELLED) {
            sub.setCanceledAt(Instant.now());
        }
        if (status == SubscriptionStatus.ACTIVE && sub.getNextDueAt() == null) {
            sub.setNextDueAt(Instant.now().plus(30, ChronoUnit.DAYS));
        }
        return toSubscription(subscriptionRepository.save(sub));
    }

    @Transactional(readOnly = true)
    public List<InvoiceResponse> listInvoices(Long customerId) {
        List<Invoice> list = customerId == null
                ? invoiceRepository.findAllByOrderByDueAtDesc()
                : invoiceRepository.findByCustomerIdOrderByDueAtDesc(requireCustomerScope(customerId));
        return list.stream().filter(inv -> {
            assertCustomerAccess(inv.getCustomer().getId());
            return true;
        }).map(this::toInvoice).toList();
    }

    @Transactional
    public InvoiceResponse generateInvoice(Long subscriptionId) {
        assertOperator();
        return billingService.generateInvoice(subscriptionId);
    }

    @Transactional
    public InvoiceResponse markInvoicePaid(Long invoiceId) {
        assertOperator();
        return billingService.markPaid(invoiceId);
    }

    @Transactional(readOnly = true)
    public CustomerNotifyResponse getNotify(Long customerId) {
        Customer customer = customerRepository.findById(requireCustomerScope(customerId))
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado"));
        assertCustomerAccess(customer.getId());
        return toNotify(customer);
    }

    @Transactional
    public CustomerNotifyResponse updateNotify(Long customerId, CustomerNotifyRequest request) {
        assertOperator();
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado"));
        if (request.telegramEnabled() != null) {
            customer.setTelegramEnabled(request.telegramEnabled());
        }
        if (request.telegramChatIds() != null) {
            customer.setTelegramChatIds(blankToNull(request.telegramChatIds()));
        }
        if (request.whatsappEnabled() != null) {
            customer.setWhatsappEnabled(request.whatsappEnabled());
        }
        if (request.whatsappPhone() != null) {
            customer.setWhatsappPhone(blankToNull(request.whatsappPhone()));
        }
        return toNotify(customerRepository.save(customer));
    }

    @Transactional
    public UserResponse createCustomerUser(CustomerUserRequest request) {
        assertOperator();
        Customer customer = customerRepository.findById(request.customerId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado"));
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmail(email).isPresent()) {
            throw new BusinessException("E-mail já cadastrado");
        }
        Role role = roleRepository.findAll().stream()
                .filter(r -> "CUSTOMER_USER".equalsIgnoreCase(r.getName()))
                .findFirst()
                .orElseThrow(() -> new BusinessException("Role CUSTOMER_USER ausente — rode as migrations"));
        User user = User.builder()
                .name(request.name().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .active(true)
                .customer(customer)
                .roles(new HashSet<>(Set.of(role)))
                .build();
        userRepository.save(user);
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.isActive(),
                null,
                null,
                customer.getId(),
                customer.getName(),
                Set.of("CUSTOMER_USER")
        );
    }

    @Transactional
    public GatewayResponse heartbeat(GatewayHeartbeatRequest request) {
        Gateway gateway = gatewayRepository.findByDeviceKey(request.deviceKey().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado"));
        gateway.setStatus(GatewayStatus.ONLINE);
        gateway.setLastSeenAt(Instant.now());
        if (request.snapshotUrl() != null && !request.snapshotUrl().isBlank()) {
            gateway.setSnapshotUrl(request.snapshotUrl().trim());
        }
        if (request.hlsUrl() != null && !request.hlsUrl().isBlank()) {
            gateway.setHlsUrl(request.hlsUrl().trim());
        }
        return toGateway(gatewayRepository.save(gateway));
    }

    @Transactional(readOnly = true)
    public GatewayResponse livePreview(Long gatewayId) {
        Gateway gateway = gatewayRepository.findById(gatewayId)
                .orElseThrow(() -> new ResourceNotFoundException("Gateway não encontrado"));
        assertCustomerAccess(gateway.getCustomer().getId());
        return toGateway(gateway);
    }

    private List<Long> resolveStoreIds(Long customerId) {
        Long scoped = customerId == null ? currentCustomerIdOrNull() : requireCustomerScope(customerId);
        if (scoped != null) {
            assertCustomerAccess(scoped);
            return storeRepository.findByCustomerIdOrderByNameAsc(scoped).stream().map(Store::getId).toList();
        }
        if (isCustomerUser()) {
            Long cid = currentCustomerIdOrNull();
            if (cid == null) {
                return List.of();
            }
            return storeRepository.findByCustomerIdOrderByNameAsc(cid).stream().map(Store::getId).toList();
        }
        return storeRepository.findAll().stream().map(Store::getId).toList();
    }

    private Long requireCustomerScope(Long customerId) {
        if (isCustomerUser()) {
            Long mine = currentCustomerIdOrNull();
            if (mine == null || !mine.equals(customerId)) {
                throw new BusinessException("Acesso negado a este cliente");
            }
        }
        return customerId;
    }

    private void assertCustomerAccess(Long customerId) {
        if (isCustomerUser()) {
            Long mine = currentCustomerIdOrNull();
            if (mine == null || !mine.equals(customerId)) {
                throw new BusinessException("Acesso negado a este cliente");
            }
        }
    }

    private void assertOperator() {
        if (isCustomerUser() && !isOperator()) {
            throw new BusinessException("Apenas operadora pode executar esta ação");
        }
    }

    private Store requireAccessibleStore(Long storeId) {
        Store store = storeRepository.findById(storeId)
                .orElseThrow(() -> new ResourceNotFoundException("Loja não encontrada"));
        if (store.getCustomer() != null) {
            assertCustomerAccess(store.getCustomer().getId());
        } else if (isCustomerUser()) {
            throw new BusinessException("Loja sem cliente vinculado");
        }
        return store;
    }

    private boolean isCustomerUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            return false;
        }
        return auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_CUSTOMER_USER"));
    }

    private boolean isOperator() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            return false;
        }
        return auth.getAuthorities().stream().anyMatch(a ->
                a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_COMPANY_ADMIN"));
    }

    private Long currentCustomerIdOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            return null;
        }
        return userRepository.findByEmail(auth.getName())
                .map(User::getCustomer)
                .map(Customer::getId)
                .orElse(null);
    }

    private CompanyCameraResponse toCamera(Camera camera) {
        Store store = camera.getStore();
        Customer customer = store == null ? null : store.getCustomer();
        Gateway gateway = store == null || customer == null
                ? null
                : gatewayRepository.findByCustomerIdOrderByNameAsc(customer.getId()).stream()
                        .filter(g -> g.getStore() == null || g.getStore().getId().equals(store.getId()))
                        .findFirst()
                        .orElse(null);
        boolean online = camera.getStatus() == CameraStatus.ONLINE
                || (camera.getStreamState() != null && camera.getStreamState() == StreamState.CONNECTED);
        return new CompanyCameraResponse(
                camera.getId(),
                store == null ? null : store.getId(),
                store == null ? null : store.getName(),
                customer == null ? null : customer.getId(),
                customer == null ? null : customer.getName(),
                camera.getName(),
                camera.getIdentifier(),
                camera.getLocation(),
                camera.getType().name(),
                camera.getDescription(),
                camera.getStatus().name(),
                camera.getStreamState() == null ? StreamState.IDLE.name() : camera.getStreamState().name(),
                camera.getLastSeenAt(),
                camera.getDemoMediaUrl(),
                camera.getSnapshotUrl() != null && !camera.getSnapshotUrl().isBlank()
                        ? camera.getSnapshotUrl()
                        : (gateway == null ? null : gateway.getSnapshotUrl()),
                gateway == null ? null : gateway.getHlsUrl(),
                online
        );
    }

    private CompanyAlertResponse toAlert(Alert alert) {
        Camera camera = alert.getCamera();
        Store store = camera.getStore();
        Customer customer = store == null ? null : store.getCustomer();
        String evidenceUrl = alertEvidenceRepository.findByAlertId(alert.getId()).stream()
                .map(AlertEvidence::getMediaUrl)
                .findFirst()
                .orElse(camera.getDemoMediaUrl());
        return new CompanyAlertResponse(
                alert.getId(),
                alert.getPublicId(),
                alert.getType().name(),
                alertLabelMapper.toLabel(alert.getType()),
                alert.getPriority().name(),
                alert.getStatus().name(),
                alert.getDescription(),
                alert.getOccurredAt(),
                camera.getId(),
                camera.getName(),
                store == null ? null : store.getId(),
                store == null ? null : store.getName(),
                customer == null ? null : customer.getId(),
                evidenceUrl
        );
    }

    private CompanyBehaviorRuleResponse toRule(BehaviorRule rule) {
        return new CompanyBehaviorRuleResponse(
                rule.getId(),
                rule.getStore().getId(),
                rule.getStore().getName(),
                rule.getCode(),
                rule.getLabel(),
                rule.getBaseType().name(),
                rule.getPriority().name(),
                rule.isEnabled(),
                rule.getCamera() == null ? null : rule.getCamera().getId(),
                rule.getCamera() == null ? null : rule.getCamera().getName(),
                rule.getParamsJson(),
                rule.getNotes(),
                rule.getUpdatedAt()
        );
    }

    private SubscriptionResponse toSubscription(Subscription sub) {
        return new SubscriptionResponse(
                sub.getId(),
                sub.getCustomer().getId(),
                sub.getCustomer().getName(),
                sub.getPlan().getId(),
                sub.getPlan().getName(),
                sub.getPlan().getMonthlyPriceCents(),
                sub.getStatus().name(),
                sub.getStartedAt(),
                sub.getNextDueAt(),
                sub.getCanceledAt(),
                sub.getNotes()
        );
    }

    private InvoiceResponse toInvoice(Invoice inv) {
        return new InvoiceResponse(
                inv.getId(),
                inv.getSubscription().getId(),
                inv.getCustomer().getId(),
                inv.getCustomer().getName(),
                inv.getAmountCents(),
                inv.getStatus().name(),
                inv.getDueAt(),
                inv.getPaidAt(),
                inv.getExternalRef(),
                inv.getProvider(),
                inv.getNotes()
        );
    }

    private CustomerNotifyResponse toNotify(Customer customer) {
        return new CustomerNotifyResponse(
                customer.getId(),
                customer.getName(),
                customer.isTelegramEnabled(),
                customer.getTelegramChatIds(),
                customer.isWhatsappEnabled(),
                customer.getWhatsappPhone()
        );
    }

    private GatewayResponse toGateway(Gateway gateway) {
        Store store = gateway.getStore();
        String gatewayType = gateway.getGatewayType() == null
                ? "GENERIC"
                : gateway.getGatewayType().name();
        return new GatewayResponse(
                gateway.getId(),
                gateway.getCustomer().getId(),
                gateway.getCustomer().getName(),
                store == null ? null : store.getId(),
                store == null ? null : store.getName(),
                gateway.getDeviceKey(),
                gateway.getName(),
                gatewayType,
                GatewayPresence.effectiveStatus(gateway),
                gateway.getLastSeenAt(),
                gateway.getNotes(),
                gateway.getSnapshotUrl(),
                gateway.getHlsUrl(),
                gateway.getApiBaseUrl(),
                gateway.getViewerBaseUrl(),
                gateway.getPublicHost()
        );
    }

    private static String normalizeCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_]", "_");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

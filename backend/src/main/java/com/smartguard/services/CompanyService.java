package com.smartguard.services;

import com.smartguard.dto.company.CompanyOverviewResponse;
import com.smartguard.dto.company.CompanyStoreRequest;
import com.smartguard.dto.company.CompanyStoreResponse;
import com.smartguard.dto.company.CustomerRequest;
import com.smartguard.dto.company.CustomerResponse;
import com.smartguard.dto.company.GatewayRequest;
import com.smartguard.dto.company.GatewayResponse;
import com.smartguard.dto.company.PlanRequest;
import com.smartguard.dto.company.PlanResponse;
import com.smartguard.entities.Customer;
import com.smartguard.entities.Gateway;
import com.smartguard.entities.Plan;
import com.smartguard.entities.Store;
import com.smartguard.entities.enums.AlertStatus;
import com.smartguard.entities.enums.GatewayStatus;
import com.smartguard.entities.enums.GatewayType;
import com.smartguard.exceptions.BusinessException;
import com.smartguard.exceptions.ResourceNotFoundException;
import com.smartguard.repositories.AlertRepository;
import com.smartguard.repositories.CameraRepository;
import com.smartguard.repositories.CustomerRepository;
import com.smartguard.repositories.GatewayRepository;
import com.smartguard.repositories.PlanRepository;
import com.smartguard.repositories.StoreRepository;
import com.smartguard.repositories.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CompanyService {

    private final PlanRepository planRepository;
    private final CustomerRepository customerRepository;
    private final GatewayRepository gatewayRepository;
    private final StoreRepository storeRepository;
    private final CameraRepository cameraRepository;
    private final UserRepository userRepository;
    private final AlertRepository alertRepository;

    @Transactional(readOnly = true)
    public CompanyOverviewResponse overview(Long customerIdFilter) {
        Instant dayStart = Instant.now().truncatedTo(ChronoUnit.DAYS);
        Long customerId = resolveCustomerScope(customerIdFilter);
        if (customerId != null) {
            List<Store> stores = storeRepository.findByCustomerIdOrderByNameAsc(customerId);
            List<Long> storeIds = stores.stream().map(Store::getId).toList();
            long cameras = storeIds.isEmpty() ? 0 : storeIds.stream().mapToLong(cameraRepository::countByStoreId).sum();
            long gateways = gatewayRepository.countByCustomerId(customerId);
            long alertsToday = storeIds.isEmpty() ? 0 : alertRepository.countByStoreIdsAndOccurredAtAfter(storeIds, dayStart);
            long underReview = storeIds.isEmpty() ? 0 : alertRepository.countByStoreIdsAndStatus(storeIds, AlertStatus.UNDER_REVIEW);
            long confirmed = storeIds.isEmpty() ? 0 : alertRepository.countByStoreIdsAndStatus(storeIds, AlertStatus.CONFIRMED);
            return new CompanyOverviewResponse(
                    1,
                    1,
                    stores.size(),
                    cameras,
                    gateways,
                    gatewayRepository.findByCustomerIdOrderByNameAsc(customerId).stream()
                            .filter(GatewayPresence::isEffectivelyOnline).count(),
                    gatewayRepository.findByCustomerIdOrderByNameAsc(customerId).stream()
                            .filter(g -> !GatewayPresence.isEffectivelyOnline(g)
                                    && g.getStatus() == GatewayStatus.PENDING).count(),
                    alertsToday,
                    underReview,
                    confirmed
            );
        }
        return new CompanyOverviewResponse(
                customerRepository.count(),
                customerRepository.findAll().stream().filter(Customer::isActive).count(),
                storeRepository.count(),
                cameraRepository.count(),
                gatewayRepository.count(),
                gatewayRepository.findAll().stream().filter(GatewayPresence::isEffectivelyOnline).count(),
                gatewayRepository.findAll().stream()
                        .filter(g -> !GatewayPresence.isEffectivelyOnline(g)
                                && g.getStatus() == GatewayStatus.PENDING)
                        .count(),
                alertRepository.countByOccurredAtBetween(dayStart, Instant.now().plus(1, ChronoUnit.DAYS)),
                alertRepository.countByStatus(AlertStatus.UNDER_REVIEW),
                alertRepository.countByStatus(AlertStatus.CONFIRMED)
        );
    }

    @Transactional(readOnly = true)
    public List<PlanResponse> listPlans() {
        return planRepository.findAllByOrderByMonthlyPriceCentsAsc().stream().map(this::toPlan).toList();
    }

    @Transactional
    public PlanResponse createPlan(PlanRequest request) {
        String code = normalizeCode(request.code());
        if (planRepository.findByCode(code).isPresent()) {
            throw new BusinessException("Já existe plano com código " + code);
        }
        Plan plan = Plan.builder()
                .code(code)
                .name(request.name().trim())
                .maxCameras(request.maxCameras())
                .monthlyPriceCents(request.monthlyPriceCents())
                .active(Boolean.TRUE.equals(request.active()))
                .notes(blankToNull(request.notes()))
                .build();
        return toPlan(planRepository.save(plan));
    }

    @Transactional(readOnly = true)
    public List<CustomerResponse> listCustomers() {
        return customerRepository.findAllByOrderByNameAsc().stream().map(this::toCustomer).toList();
    }

    @Transactional
    public CustomerResponse createCustomer(CustomerRequest request) {
        Plan plan = resolvePlan(request.planId());
        Customer customer = Customer.builder()
                .name(request.name().trim())
                .document(blankToNull(request.document()))
                .email(blankToNull(request.email()))
                .phone(blankToNull(request.phone()))
                .active(request.active() == null || Boolean.TRUE.equals(request.active()))
                .plan(plan)
                .notes(blankToNull(request.notes()))
                .build();
        return toCustomer(customerRepository.save(customer));
    }

    @Transactional
    public CustomerResponse updateCustomer(Long id, CustomerRequest request) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado: " + id));
        customer.setName(request.name().trim());
        customer.setDocument(blankToNull(request.document()));
        customer.setEmail(blankToNull(request.email()));
        customer.setPhone(blankToNull(request.phone()));
        customer.setActive(request.active() == null || Boolean.TRUE.equals(request.active()));
        customer.setPlan(resolvePlan(request.planId()));
        customer.setNotes(blankToNull(request.notes()));
        return toCustomer(customerRepository.save(customer));
    }

    @Transactional(readOnly = true)
    public List<CompanyStoreResponse> listStores(Long customerIdFilter) {
        Long customerId = resolveCustomerScope(customerIdFilter);
        List<Store> stores = customerId == null
                ? storeRepository.findAll()
                : storeRepository.findByCustomerIdOrderByNameAsc(customerId);
        return stores.stream().map(this::toStore).toList();
    }

    @Transactional
    public CompanyStoreResponse createStore(CompanyStoreRequest request) {
        Customer customer = customerRepository.findById(request.customerId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado: " + request.customerId()));
        Plan plan = request.planId() != null ? resolvePlan(request.planId()) : customer.getPlan();
        Integer maxCameras = request.maxCameras();
        if (maxCameras == null && plan != null) {
            maxCameras = plan.getMaxCameras();
        }
        Store store = Store.builder()
                .name(request.name().trim())
                .address(blankToNull(request.address()))
                .phone(blankToNull(request.phone()))
                .customer(customer)
                .plan(plan)
                .maxCameras(maxCameras)
                .build();
        return toStore(storeRepository.save(store));
    }

    @Transactional(readOnly = true)
    public List<GatewayResponse> listGateways(Long customerIdFilter) {
        Long customerId = resolveCustomerScope(customerIdFilter);
        List<Gateway> gateways = customerId == null
                ? gatewayRepository.findAllByOrderByNameAsc()
                : gatewayRepository.findByCustomerIdOrderByNameAsc(customerId);
        return gateways.stream().map(this::toGateway).toList();
    }

    /**
     * CUSTOMER_USER: sempre o próprio cliente.
     * Operadora: pode filtrar por customerId; sem filtro = visão global.
     */
    private Long resolveCustomerScope(Long customerIdFilter) {
        Long mine = currentCustomerIdOrNull();
        if (mine != null) {
            if (customerIdFilter != null && !mine.equals(customerIdFilter)) {
                throw new BusinessException("Acesso negado a este cliente");
            }
            return mine;
        }
        if (customerIdFilter == null) {
            return null;
        }
        if (!customerRepository.existsById(customerIdFilter)) {
            throw new ResourceNotFoundException("Cliente não encontrado: " + customerIdFilter);
        }
        return customerIdFilter;
    }

    private Long currentCustomerIdOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            return null;
        }
        boolean customerUser = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER_USER".equals(a.getAuthority()));
        if (!customerUser) {
            return null;
        }
        return userRepository.findByEmail(auth.getName())
                .map(u -> u.getCustomer() == null ? null : u.getCustomer().getId())
                .orElse(null);
    }

    @Transactional
    public GatewayResponse createGateway(GatewayRequest request) {
        Customer customer = customerRepository.findById(request.customerId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado: " + request.customerId()));
        Store store = null;
        if (request.storeId() != null) {
            store = storeRepository.findById(request.storeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Loja não encontrada: " + request.storeId()));
            if (store.getCustomer() == null || !store.getCustomer().getId().equals(customer.getId())) {
                throw new BusinessException("A loja não pertence ao cliente selecionado");
            }
        }
        String deviceKey = blankToNull(request.deviceKey());
        if (deviceKey == null) {
            deviceKey = UUID.randomUUID().toString().replace("-", "");
        } else {
            deviceKey = deviceKey.trim();
            if (gatewayRepository.findByDeviceKey(deviceKey).isPresent()) {
                throw new BusinessException("deviceKey já está em uso por outro gateway");
            }
        }
        Gateway gateway = Gateway.builder()
                .customer(customer)
                .store(store)
                .deviceKey(deviceKey)
                .name(request.name().trim())
                .gatewayType(parseGatewayType(request.gatewayType()))
                .status(GatewayStatus.PENDING)
                .apiBaseUrl(blankToNull(request.apiBaseUrl()))
                .viewerBaseUrl(blankToNull(request.viewerBaseUrl()))
                .publicHost(blankToNull(request.publicHost()))
                .notes(blankToNull(request.notes()))
                .build();
        return toGateway(gatewayRepository.save(gateway));
    }

    private static GatewayType parseGatewayType(String raw) {
        if (raw == null || raw.isBlank()) {
            return GatewayType.GENERIC;
        }
        try {
            return GatewayType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Tipo de gateway inválido: " + raw);
        }
    }

    private Plan resolvePlan(Long planId) {
        if (planId == null) {
            return null;
        }
        return planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Plano não encontrado: " + planId));
    }

    private PlanResponse toPlan(Plan plan) {
        return new PlanResponse(
                plan.getId(),
                plan.getCode(),
                plan.getName(),
                plan.getMaxCameras(),
                plan.getMonthlyPriceCents(),
                plan.isActive(),
                plan.getNotes()
        );
    }

    private CustomerResponse toCustomer(Customer customer) {
        Plan plan = customer.getPlan();
        return new CustomerResponse(
                customer.getId(),
                customer.getName(),
                customer.getDocument(),
                customer.getEmail(),
                customer.getPhone(),
                customer.isActive(),
                plan == null ? null : plan.getId(),
                plan == null ? null : plan.getName(),
                plan == null ? null : plan.getMaxCameras(),
                (int) storeRepository.countByCustomerId(customer.getId()),
                (int) gatewayRepository.countByCustomerId(customer.getId()),
                customer.getNotes()
        );
    }

    private CompanyStoreResponse toStore(Store store) {
        Customer customer = store.getCustomer();
        Plan plan = store.getPlan();
        return new CompanyStoreResponse(
                store.getId(),
                store.getName(),
                store.getAddress(),
                store.getPhone(),
                customer == null ? null : customer.getId(),
                customer == null ? null : customer.getName(),
                plan == null ? null : plan.getId(),
                plan == null ? null : plan.getName(),
                store.getMaxCameras(),
                cameraRepository.countByStoreId(store.getId())
        );
    }

    private GatewayResponse toGateway(Gateway gateway) {
        Customer customer = gateway.getCustomer();
        Store store = gateway.getStore();
        GatewayType type = gateway.getGatewayType() == null ? GatewayType.GENERIC : gateway.getGatewayType();
        return new GatewayResponse(
                gateway.getId(),
                customer.getId(),
                customer.getName(),
                store == null ? null : store.getId(),
                store == null ? null : store.getName(),
                gateway.getDeviceKey(),
                gateway.getName(),
                type.name(),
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

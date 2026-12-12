package com.smartguard.controllers;

import com.smartguard.dto.auth.UserResponse;
import com.smartguard.dto.company.CompanyAlertResponse;
import com.smartguard.dto.company.CompanyBehaviorRuleRequest;
import com.smartguard.dto.company.CompanyBehaviorRuleResponse;
import com.smartguard.dto.company.CompanyCameraRequest;
import com.smartguard.dto.company.CompanyCameraResponse;
import com.smartguard.dto.company.CompanyOverviewResponse;
import com.smartguard.dto.company.CompanyStoreRequest;
import com.smartguard.dto.company.CompanyStoreResponse;
import com.smartguard.dto.company.CustomerNotifyRequest;
import com.smartguard.dto.company.CustomerNotifyResponse;
import com.smartguard.dto.company.CustomerRequest;
import com.smartguard.dto.company.CustomerResponse;
import com.smartguard.dto.company.CustomerUserRequest;
import com.smartguard.dto.company.GatewayConnectionRequest;
import com.smartguard.dto.company.GatewayHealthResponse;
import com.smartguard.dto.company.GatewayRemoteAlertItem;
import com.smartguard.dto.company.GatewayRemoteCameraItem;
import com.smartguard.dto.company.GatewayRequest;
import com.smartguard.dto.company.GatewayResponse;
import com.smartguard.dto.company.InvoiceResponse;
import com.smartguard.dto.company.MonitoringItemResponse;
import com.smartguard.dto.company.PlanRequest;
import com.smartguard.dto.company.PlanResponse;
import com.smartguard.dto.company.SubscriptionRequest;
import com.smartguard.dto.company.SubscriptionResponse;
import com.smartguard.entities.enums.SubscriptionStatus;
import com.smartguard.services.CompanyOpsService;
import com.smartguard.services.CompanyService;
import com.smartguard.services.GatewayConnectionService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Painel cloud: cadastro + operação (câmeras, alertas, IA, mensalidades, notify).
 */
@RestController
@RequestMapping("/api/company")
@RequiredArgsConstructor
public class CompanyController {

    private final CompanyService companyService;
    private final CompanyOpsService companyOpsService;
    private final GatewayConnectionService gatewayConnectionService;

    @GetMapping("/overview")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public CompanyOverviewResponse overview() {
        return companyService.overview();
    }

    @GetMapping("/plans")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public List<PlanResponse> plans() {
        return companyService.listPlans();
    }

    @PostMapping("/plans")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public PlanResponse createPlan(@Valid @RequestBody PlanRequest request) {
        return companyService.createPlan(request);
    }

    @GetMapping("/customers")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public List<CustomerResponse> customers() {
        return companyService.listCustomers();
    }

    @PostMapping("/customers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CustomerResponse createCustomer(@Valid @RequestBody CustomerRequest request) {
        return companyService.createCustomer(request);
    }

    @PutMapping("/customers/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CustomerResponse updateCustomer(@PathVariable Long id, @Valid @RequestBody CustomerRequest request) {
        return companyService.updateCustomer(id, request);
    }

    @GetMapping("/stores")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<CompanyStoreResponse> stores() {
        return companyService.listStores();
    }

    @PostMapping("/stores")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CompanyStoreResponse createStore(@Valid @RequestBody CompanyStoreRequest request) {
        return companyService.createStore(request);
    }

    @GetMapping("/gateways")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<GatewayResponse> gateways() {
        return companyService.listGateways();
    }

    @PostMapping("/gateways")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public GatewayResponse createGateway(@Valid @RequestBody GatewayRequest request) {
        return companyService.createGateway(request);
    }

    @GetMapping("/cameras")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<CompanyCameraResponse> cameras(@RequestParam(required = false) Long customerId) {
        return companyOpsService.listCameras(customerId);
    }

    @PostMapping("/cameras")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CompanyCameraResponse createCamera(@Valid @RequestBody CompanyCameraRequest request) {
        return companyOpsService.createCamera(request);
    }

    @GetMapping("/monitoring")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<MonitoringItemResponse> monitoring(@RequestParam(required = false) Long customerId) {
        return companyOpsService.monitoring(customerId);
    }

    @GetMapping("/alerts")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<CompanyAlertResponse> alerts(
            @RequestParam(required = false) Long customerId,
            @RequestParam(defaultValue = "50") int limit
    ) {
        return companyOpsService.listAlerts(customerId, limit);
    }

    @GetMapping("/behavior-rules")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<CompanyBehaviorRuleResponse> behaviorRules(@RequestParam Long storeId) {
        return companyOpsService.listRules(storeId);
    }

    @PostMapping("/behavior-rules")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CompanyBehaviorRuleResponse createBehaviorRule(@Valid @RequestBody CompanyBehaviorRuleRequest request) {
        return companyOpsService.createRule(request);
    }

    @PutMapping("/behavior-rules/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CompanyBehaviorRuleResponse updateBehaviorRule(
            @PathVariable Long id,
            @Valid @RequestBody CompanyBehaviorRuleRequest request
    ) {
        return companyOpsService.updateRule(id, request);
    }

    @GetMapping("/subscriptions")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<SubscriptionResponse> subscriptions(@RequestParam(required = false) Long customerId) {
        return companyOpsService.listSubscriptions(customerId);
    }

    @PostMapping("/subscriptions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public SubscriptionResponse createSubscription(@Valid @RequestBody SubscriptionRequest request) {
        return companyOpsService.createSubscription(request);
    }

    @PutMapping("/subscriptions/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public SubscriptionResponse updateSubscriptionStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        SubscriptionStatus status = SubscriptionStatus.valueOf(body.get("status").trim().toUpperCase());
        return companyOpsService.updateSubscriptionStatus(id, status);
    }

    @GetMapping("/invoices")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<InvoiceResponse> invoices(@RequestParam(required = false) Long customerId) {
        return companyOpsService.listInvoices(customerId);
    }

    @PostMapping("/subscriptions/{id}/invoices")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public InvoiceResponse generateInvoice(@PathVariable Long id) {
        return companyOpsService.generateInvoice(id);
    }

    @PostMapping("/invoices/{id}/pay")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public InvoiceResponse markInvoicePaid(@PathVariable Long id) {
        return companyOpsService.markInvoicePaid(id);
    }

    @GetMapping("/customers/{id}/notify")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public CustomerNotifyResponse getNotify(@PathVariable Long id) {
        return companyOpsService.getNotify(id);
    }

    @PutMapping("/customers/{id}/notify")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public CustomerNotifyResponse updateNotify(
            @PathVariable Long id,
            @Valid @RequestBody CustomerNotifyRequest request
    ) {
        return companyOpsService.updateNotify(id, request);
    }

    @PostMapping("/customer-users")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public UserResponse createCustomerUser(@Valid @RequestBody CustomerUserRequest request) {
        return companyOpsService.createCustomerUser(request);
    }

    @GetMapping("/gateways/{id}/live")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public GatewayResponse livePreview(@PathVariable Long id) {
        return companyOpsService.livePreview(id);
    }

    @PutMapping("/gateways/{id}/connection")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN')")
    public GatewayResponse updateGatewayConnection(
            @PathVariable Long id,
            @Valid @RequestBody GatewayConnectionRequest request
    ) {
        return gatewayConnectionService.updateConnection(id, request);
    }

    @PostMapping("/gateways/{id}/health")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public GatewayHealthResponse gatewayHealth(@PathVariable Long id) {
        return gatewayConnectionService.checkHealth(id);
    }

    @GetMapping("/gateways/{id}/remote/cameras")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<GatewayRemoteCameraItem> remoteCameras(@PathVariable Long id) {
        return gatewayConnectionService.remoteCameras(id);
    }

    @GetMapping("/gateways/{id}/remote/alerts")
    @PreAuthorize("hasAnyRole('ADMIN', 'COMPANY_ADMIN', 'CUSTOMER_USER')")
    public List<GatewayRemoteAlertItem> remoteAlerts(@PathVariable Long id) {
        return gatewayConnectionService.remoteAlerts(id);
    }
}

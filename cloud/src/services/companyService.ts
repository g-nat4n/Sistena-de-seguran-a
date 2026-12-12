import { api } from './api'
import type {
  BehaviorRuleItem,
  BehaviorRulePayload,
  CompanyAlertItem,
  CompanyCameraItem,
  CompanyCameraPayload,
  CompanyOverview,
  CompanyStoreItem,
  CompanyStorePayload,
  CustomerItem,
  CustomerNotify,
  CustomerNotifyPayload,
  CustomerPayload,
  CustomerUserPayload,
  GatewayConnectionPayload,
  GatewayHealthResult,
  GatewayItem,
  GatewayPayload,
  GatewayRemoteAlert,
  GatewayRemoteCamera,
  InvoiceItem,
  MonitoringItem,
  PlanItem,
  PlanPayload,
  SubscriptionItem,
  SubscriptionPayload,
} from '../types/company'
import type { AuthUser } from '../types/auth'

export async function fetchCompanyOverview() {
  const { data } = await api.get<CompanyOverview>('/company/overview')
  return data
}

export async function fetchPlans() {
  const { data } = await api.get<PlanItem[]>('/company/plans')
  return data
}

export async function createPlan(payload: PlanPayload) {
  const { data } = await api.post<PlanItem>('/company/plans', payload)
  return data
}

export async function fetchCustomers() {
  const { data } = await api.get<CustomerItem[]>('/company/customers')
  return data
}

export async function createCustomer(payload: CustomerPayload) {
  const { data } = await api.post<CustomerItem>('/company/customers', payload)
  return data
}

export async function fetchCompanyStores() {
  const { data } = await api.get<CompanyStoreItem[]>('/company/stores')
  return data
}

export async function createCompanyStore(payload: CompanyStorePayload) {
  const { data } = await api.post<CompanyStoreItem>('/company/stores', payload)
  return data
}

export async function fetchGateways() {
  const { data } = await api.get<GatewayItem[]>('/company/gateways')
  return data
}

export async function createGateway(payload: GatewayPayload) {
  const { data } = await api.post<GatewayItem>('/company/gateways', payload)
  return data
}

export async function fetchCompanyCameras(customerId?: number) {
  const { data } = await api.get<CompanyCameraItem[]>('/company/cameras', {
    params: customerId ? { customerId } : undefined,
  })
  return data
}

export async function createCompanyCamera(payload: CompanyCameraPayload) {
  const { data } = await api.post<CompanyCameraItem>('/company/cameras', payload)
  return data
}

export async function fetchMonitoring(customerId?: number) {
  const { data } = await api.get<MonitoringItem[]>('/company/monitoring', {
    params: customerId ? { customerId } : undefined,
  })
  return data
}

export async function fetchCompanyAlerts(customerId?: number, limit = 50) {
  const { data } = await api.get<CompanyAlertItem[]>('/company/alerts', {
    params: { customerId, limit },
  })
  return data
}

export async function fetchBehaviorRules(storeId: number) {
  const { data } = await api.get<BehaviorRuleItem[]>('/company/behavior-rules', {
    params: { storeId },
  })
  return data
}

export async function createBehaviorRule(payload: BehaviorRulePayload) {
  const { data } = await api.post<BehaviorRuleItem>('/company/behavior-rules', payload)
  return data
}

export async function updateBehaviorRule(id: number, payload: BehaviorRulePayload) {
  const { data } = await api.put<BehaviorRuleItem>(`/company/behavior-rules/${id}`, payload)
  return data
}

export async function fetchSubscriptions(customerId?: number) {
  const { data } = await api.get<SubscriptionItem[]>('/company/subscriptions', {
    params: customerId ? { customerId } : undefined,
  })
  return data
}

export async function createSubscription(payload: SubscriptionPayload) {
  const { data } = await api.post<SubscriptionItem>('/company/subscriptions', payload)
  return data
}

export async function updateSubscriptionStatus(id: number, status: string) {
  const { data } = await api.put<SubscriptionItem>(`/company/subscriptions/${id}/status`, { status })
  return data
}

export async function fetchInvoices(customerId?: number) {
  const { data } = await api.get<InvoiceItem[]>('/company/invoices', {
    params: customerId ? { customerId } : undefined,
  })
  return data
}

export async function generateInvoice(subscriptionId: number) {
  const { data } = await api.post<InvoiceItem>(`/company/subscriptions/${subscriptionId}/invoices`)
  return data
}

export async function markInvoicePaid(id: number) {
  const { data } = await api.post<InvoiceItem>(`/company/invoices/${id}/pay`)
  return data
}

export async function fetchCustomerNotify(customerId: number) {
  const { data } = await api.get<CustomerNotify>(`/company/customers/${customerId}/notify`)
  return data
}

export async function updateCustomerNotify(customerId: number, payload: CustomerNotifyPayload) {
  const { data } = await api.put<CustomerNotify>(`/company/customers/${customerId}/notify`, payload)
  return data
}

export async function createCustomerUser(payload: CustomerUserPayload) {
  const { data } = await api.post<AuthUser>('/company/customer-users', payload)
  return data
}

export async function fetchGatewayLive(id: number) {
  const { data } = await api.get<GatewayItem>(`/company/gateways/${id}/live`)
  return data
}

export async function updateGatewayConnection(id: number, payload: GatewayConnectionPayload) {
  const { data } = await api.put<GatewayItem>(`/company/gateways/${id}/connection`, payload)
  return data
}

export async function testGatewayHealth(id: number) {
  const { data } = await api.post<GatewayHealthResult>(`/company/gateways/${id}/health`)
  return data
}

export async function fetchRemoteCameras(id: number) {
  const { data } = await api.get<GatewayRemoteCamera[]>(`/company/gateways/${id}/remote/cameras`)
  return data
}

export async function fetchRemoteAlerts(id: number) {
  const { data } = await api.get<GatewayRemoteAlert[]>(`/company/gateways/${id}/remote/alerts`)
  return data
}

import { api } from './api'
import type {
  CompanyOverview,
  CompanyStoreItem,
  CompanyStorePayload,
  CustomerItem,
  CustomerPayload,
  GatewayItem,
  GatewayPayload,
  PlanItem,
  PlanPayload,
} from '../types/company'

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

export async function updateCustomer(id: number, payload: CustomerPayload) {
  const { data } = await api.put<CustomerItem>(`/company/customers/${id}`, payload)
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

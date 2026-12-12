export interface CompanyOverview {
  customers: number
  activeCustomers: number
  stores: number
  cameras: number
  gateways: number
  gatewaysOnline: number
  gatewaysPending: number
}

export interface PlanItem {
  id: number
  code: string
  name: string
  maxCameras: number
  monthlyPriceCents: number
  active: boolean
  notes?: string | null
}

export interface CustomerItem {
  id: number
  name: string
  document?: string | null
  email?: string | null
  phone?: string | null
  active: boolean
  planId?: number | null
  planName?: string | null
  planMaxCameras?: number | null
  storeCount: number
  gatewayCount: number
  notes?: string | null
}

export interface CompanyStoreItem {
  id: number
  name: string
  address?: string | null
  phone?: string | null
  customerId?: number | null
  customerName?: string | null
  planId?: number | null
  planName?: string | null
  maxCameras?: number | null
  cameraCount: number
}

export interface GatewayItem {
  id: number
  customerId: number
  customerName: string
  storeId?: number | null
  storeName?: string | null
  deviceKey: string
  name: string
  gatewayType?: string | null
  status: string
  lastSeenAt?: string | null
  notes?: string | null
  snapshotUrl?: string | null
  hlsUrl?: string | null
  apiBaseUrl?: string | null
  viewerBaseUrl?: string | null
  publicHost?: string | null
}

export interface GatewayConnectionPayload {
  gatewayType?: string
  apiBaseUrl?: string
  viewerBaseUrl?: string
  publicHost?: string
  notes?: string
}

export interface GatewayHealthResult {
  gatewayId: number
  online: boolean
  status: string
  checkedAt: string
  message: string
  httpStatus?: number | null
  latencyMs?: number | null
}

export interface GatewayRemoteCamera {
  id: number
  name: string
  identifier: string
  status?: string | null
  streamState?: string | null
  lastSeenAt?: string | null
  online: boolean
  viewerUrl?: string | null
  whepUrl?: string | null
}

export interface GatewayRemoteAlert {
  id: number
  type?: string | null
  priority?: string | null
  status?: string | null
  description?: string | null
  occurredAt?: string | null
  cameraId?: number | null
  cameraName?: string | null
}

export interface CompanyCameraItem {
  id: number
  storeId?: number | null
  storeName?: string | null
  customerId?: number | null
  customerName?: string | null
  name: string
  identifier: string
  location: string
  type: string
  description?: string | null
  status: string
  streamState: string
  lastSeenAt?: string | null
  demoMediaUrl?: string | null
  snapshotUrl?: string | null
  hlsUrl?: string | null
  online: boolean
}

export interface MonitoringItem {
  kind: string
  id: number
  name: string
  customerId?: number | null
  customerName?: string | null
  storeId?: number | null
  storeName?: string | null
  status: string
  lastSeenAt?: string | null
  previewUrl?: string | null
}

export interface CompanyAlertItem {
  id: number
  publicId: string
  type: string
  typeLabel: string
  priority: string
  status: string
  description: string
  occurredAt: string
  cameraId: number
  cameraName: string
  storeId?: number | null
  storeName?: string | null
  customerId?: number | null
  evidenceUrl?: string | null
}

export interface BehaviorRuleItem {
  id: number
  storeId: number
  storeName: string
  code: string
  label: string
  baseType: string
  priority: string
  enabled: boolean
  cameraId?: number | null
  cameraName?: string | null
  paramsJson?: string | null
  notes?: string | null
  updatedAt?: string | null
}

export interface SubscriptionItem {
  id: number
  customerId: number
  customerName: string
  planId: number
  planName: string
  monthlyPriceCents: number
  status: string
  startedAt: string
  nextDueAt?: string | null
  canceledAt?: string | null
  notes?: string | null
}

export interface InvoiceItem {
  id: number
  subscriptionId: number
  customerId: number
  customerName: string
  amountCents: number
  status: string
  dueAt: string
  paidAt?: string | null
  externalRef?: string | null
  provider?: string | null
  notes?: string | null
}

export interface CustomerNotify {
  customerId: number
  customerName: string
  telegramEnabled: boolean
  telegramChatIds?: string | null
  whatsappEnabled: boolean
  whatsappPhone?: string | null
}

export interface PlanPayload {
  code: string
  name: string
  maxCameras: number
  monthlyPriceCents: number
  active: boolean
  notes?: string
}

export interface CustomerPayload {
  name: string
  document?: string
  email?: string
  phone?: string
  planId?: number | null
  active?: boolean
  notes?: string
}

export interface CompanyStorePayload {
  customerId: number
  name: string
  address?: string
  phone?: string
  planId?: number | null
  maxCameras?: number | null
}

export interface GatewayPayload {
  customerId: number
  storeId?: number | null
  name: string
  gatewayType?: string
  apiBaseUrl?: string
  viewerBaseUrl?: string
  publicHost?: string
  deviceKey?: string
  notes?: string
}

export interface CompanyCameraPayload {
  storeId: number
  name: string
  identifier: string
  location: string
  type: string
  description?: string
  status: string
  demoMediaUrl?: string
}

export interface BehaviorRulePayload {
  storeId: number
  code?: string
  label: string
  baseType: string
  priority: string
  enabled: boolean
  cameraId?: number | null
  paramsJson?: string
  notes?: string
}

export interface SubscriptionPayload {
  customerId: number
  planId: number
  status: string
  nextDueAt?: string
  notes?: string
}

export interface CustomerNotifyPayload {
  telegramEnabled?: boolean
  telegramChatIds?: string
  whatsappEnabled?: boolean
  whatsappPhone?: string
}

export interface CustomerUserPayload {
  customerId: number
  name: string
  email: string
  password: string
}

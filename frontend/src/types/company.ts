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
  status: string
  lastSeenAt?: string | null
  notes?: string | null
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
  notes?: string
}

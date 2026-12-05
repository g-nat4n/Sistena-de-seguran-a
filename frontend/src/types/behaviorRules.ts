export interface BehaviorRule {
  id: number
  code: string
  label: string
  baseType: string
  baseTypeLabel: string
  priority: string
  enabled: boolean
  cameraId: number | null
  cameraName: string | null
  paramsJson: string | null
  notes: string | null
  updatedAt: string
}

export interface BehaviorRulePayload {
  code: string
  label: string
  baseType: string
  priority: string
  enabled: boolean
  cameraId?: number | null
  paramsJson?: string | null
  notes?: string | null
}

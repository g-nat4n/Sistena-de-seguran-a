import { api } from './api'

import type { BehaviorRule, BehaviorRulePayload } from '../types/behaviorRules'

export interface DetectionConfigItem {
  id: number
  alertType: string
  alertTypeLabel: string
  defaultPriority: string
  enabled: boolean
  monitoringArea: string
  notes: string
  paramsJson?: string | null
}

export interface StoreSettings {
  id: number
  name: string
  address: string
  phone: string
  businessHoursStart: string
  businessHoursEnd: string
  detectionConfigs: DetectionConfigItem[]
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const { data } = await api.get<StoreSettings>('/settings/store')
  return data
}

export async function fetchRegistrationOpen(): Promise<boolean> {
  const { data } = await api.get<{ open: boolean }>('/settings/registration')
  return Boolean(data.open)
}

export async function setRegistrationOpen(open: boolean): Promise<boolean> {
  const { data } = await api.put<{ open: boolean }>('/settings/registration', { open })
  return Boolean(data.open)
}

export interface NotificationSettings {
  telegramEnabled: boolean
  telegramBotTokenMasked: string
  telegramBotTokenSet: boolean
  telegramChatIds: string
  emailEnabled: boolean
  smtpHost: string
  smtpPort: number
  smtpUsername: string
  smtpPasswordSet: boolean
  smtpStartTls: boolean
  emailFrom: string
  emailTo: string
  minPriority: string
}

export type NotificationSettingsPayload = {
  telegramEnabled?: boolean
  telegramBotToken?: string
  telegramChatIds?: string
  emailEnabled?: boolean
  smtpHost?: string
  smtpPort?: number
  smtpUsername?: string
  smtpPassword?: string
  smtpStartTls?: boolean
  emailFrom?: string
  emailTo?: string
  minPriority?: string
}

export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  const { data } = await api.get<NotificationSettings>('/settings/notifications')
  return data
}

export async function saveNotificationSettings(
  payload: NotificationSettingsPayload,
): Promise<NotificationSettings> {
  const { data } = await api.put<NotificationSettings>('/settings/notifications', payload)
  return data
}

export async function testNotificationSettings(): Promise<string[]> {
  const { data } = await api.post<{ ok: boolean; results: string[] }>('/settings/notifications/test')
  return data.results ?? []
}

export async function updateDetectionConfig(
  id: number,
  payload: {
    defaultPriority: string
    enabled: boolean
    monitoringArea?: string
    notes?: string
    paramsJson?: string | null
  },
): Promise<DetectionConfigItem> {
  const { data } = await api.put<DetectionConfigItem>(`/settings/detection/${id}`, payload)
  return data
}

export async function fetchBehaviorRules(): Promise<BehaviorRule[]> {
  const { data } = await api.get<BehaviorRule[]>('/settings/behavior-rules')
  return data
}

export async function createBehaviorRule(payload: BehaviorRulePayload): Promise<BehaviorRule> {
  const { data } = await api.post<BehaviorRule>('/settings/behavior-rules', payload)
  return data
}

export async function updateBehaviorRule(
  id: number,
  payload: BehaviorRulePayload,
): Promise<BehaviorRule> {
  const { data } = await api.put<BehaviorRule>(`/settings/behavior-rules/${id}`, payload)
  return data
}

export async function deleteBehaviorRule(id: number): Promise<void> {
  await api.delete(`/settings/behavior-rules/${id}`)
}

export interface TrainingSample {
  id: number
  alertType: string
  alertTypeLabel: string
  label: string
  verdict: string
  mediaUrl: string
  cameraId: number | null
  cameraName: string | null
  notes: string | null
  createdAt: string
}

export async function fetchTrainingSamples(): Promise<TrainingSample[]> {
  const { data } = await api.get<TrainingSample[]>('/settings/training-samples')
  return data
}

export async function uploadTrainingSample(payload: {
  file: File
  alertType: string
  verdict: 'POSITIVE' | 'NEGATIVE'
  label?: string
  cameraId?: number
  notes?: string
}): Promise<TrainingSample> {
  const form = new FormData()
  form.append('file', payload.file)
  form.append('alertType', payload.alertType)
  form.append('verdict', payload.verdict)
  if (payload.label) form.append('label', payload.label)
  if (payload.cameraId != null) form.append('cameraId', String(payload.cameraId))
  if (payload.notes) form.append('notes', payload.notes)
  // Sem Content-Type manual (o interceptor remove e o browser define o boundary).
  // Timeout alto: vídeos de celular demoram mais que o default de 15s.
  const { data } = await api.post<TrainingSample>('/settings/training-samples', form, {
    timeout: 180_000,
  })
  return data
}

export async function deleteTrainingSample(id: number): Promise<void> {
  await api.delete(`/settings/training-samples/${id}`)
}

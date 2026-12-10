import { api } from './api'
import type { AlertStatusValue, CameraRtspConfigPayload, StreamActionResponse } from '../types/setup'

/**
 * Endpoints que já existem no backend (CameraController / AlertController).
 * Observação: hoje /api/cameras/{id}/rtsp exige ADMIN ou MANAGER; COMPANY_ADMIN recebe 403.
 */
export async function configureCameraRtsp(cameraId: number, payload: CameraRtspConfigPayload) {
  const { data } = await api.put(`/cameras/${cameraId}/rtsp`, payload)
  return data
}

export async function testCameraRtsp(cameraId: number) {
  const { data } = await api.post<StreamActionResponse>(`/cameras/${cameraId}/rtsp/test`)
  return data
}

export async function updateAlertStatus(alertId: number, status: AlertStatusValue, notes?: string) {
  const { data } = await api.patch(`/alerts/${alertId}/status`, { status, notes })
  return data
}

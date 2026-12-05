import { api } from './api'
import type { Camera, CameraFormData, CameraRtspConfig, StreamActionResult } from '../types/camera'
import type { CameraZonesPayload, CameraZonesResponse } from '../types/zones'

export async function fetchCameras(): Promise<Camera[]> {
  const { data } = await api.get<Camera[]>('/cameras')
  return data
}

export async function fetchCameraById(id: number): Promise<Camera> {
  const { data } = await api.get<Camera>(`/cameras/${id}`)
  return data
}

export async function createCamera(payload: CameraFormData): Promise<Camera> {
  const { data } = await api.post<Camera>('/cameras', payload)
  return data
}

export async function updateCamera(id: number, payload: CameraFormData): Promise<Camera> {
  const { data } = await api.put<Camera>(`/cameras/${id}`, payload)
  return data
}

export async function deleteCamera(id: number): Promise<void> {
  await api.delete(`/cameras/${id}`)
}

export async function configureCameraRtsp(id: number, payload: CameraRtspConfig): Promise<Camera> {
  const { data } = await api.put<Camera>(`/cameras/${id}/rtsp`, payload)
  return data
}

export async function testCameraRtsp(id: number): Promise<StreamActionResult> {
  const { data } = await api.post<StreamActionResult>(`/cameras/${id}/rtsp/test`)
  return data
}

export async function startCameraStream(id: number): Promise<StreamActionResult> {
  const { data } = await api.post<StreamActionResult>(`/cameras/${id}/stream/start`)
  return data
}

export async function stopCameraStream(id: number): Promise<StreamActionResult> {
  const { data } = await api.post<StreamActionResult>(`/cameras/${id}/stream/stop`)
  return data
}

export async function fetchCameraZones(id: number): Promise<CameraZonesResponse> {
  const { data } = await api.get<CameraZonesResponse>(`/cameras/${id}/zones`)
  return data
}

export async function saveCameraZones(
  id: number,
  payload: CameraZonesPayload,
): Promise<CameraZonesResponse> {
  const { data } = await api.put<CameraZonesResponse>(`/cameras/${id}/zones`, {
    zonesJson: JSON.stringify(payload),
  })
  return data
}

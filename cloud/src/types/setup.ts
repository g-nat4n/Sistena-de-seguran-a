/** Tipos usados pelo assistente de câmeras e pela área do cliente. */

export interface CameraRtspConfigPayload {
  host: string
  port: number
  path: string
  username: string
  /** Só na escrita; o backend cifra (AES-GCM) e nunca devolve. */
  password: string
}

export interface StreamActionResponse {
  cameraId: number
  streamState: string
  success: boolean
  message: string
}

/** Valores do enum AlertStatus do backend. */
export type AlertStatusValue = 'NEW' | 'UNDER_REVIEW' | 'CONFIRMED' | 'DISCARDED'

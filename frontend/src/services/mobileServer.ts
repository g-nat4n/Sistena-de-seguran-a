import { Capacitor } from '@capacitor/core'

const STORAGE_KEY = 'smartguard.mobileServerUrl'
const CONNECTED_KEY = 'smartguard.mobileConnected'
export const DEFAULT_MOBILE_SERVER_URL = 'http://100.73.67.50:4173'

export function getSavedMobileServerUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_MOBILE_SERVER_URL
  const saved = window.localStorage.getItem(STORAGE_KEY)?.trim()
  return saved || DEFAULT_MOBILE_SERVER_URL
}

export function saveMobileServerUrl(url: string) {
  window.localStorage.setItem(STORAGE_KEY, normalizeServerUrl(url))
}

export function markMobileConnected(connected: boolean) {
  if (typeof window === 'undefined') return
  if (connected) window.localStorage.setItem(CONNECTED_KEY, '1')
  else window.localStorage.removeItem(CONNECTED_KEY)
}

export function isMobileConnected(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(CONNECTED_KEY) === '1'
}

export function normalizeServerUrl(raw: string): string {
  let url = raw.trim()
  if (!url) return DEFAULT_MOBILE_SERVER_URL
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`
  return url.replace(/\/+$/, '')
}

export function resolveMobileApiBase(serverUrl?: string): string {
  const base = normalizeServerUrl(serverUrl || getSavedMobileServerUrl())
  return `${base}/api`
}

export function isNativeMobileShell(): boolean {
  if (typeof window === 'undefined') return false
  if (Capacitor.isNativePlatform()) return true
  return window.location.hostname === 'localhost' && window.navigator.userAgent.includes('Android')
}

export function isRemoteSmartGuardHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  if (!host || host === 'localhost' || host === '127.0.0.1') return false
  // Capacitor WebView usa https://localhost
  if (host === 'localhost') return false
  return true
}

/** No APK: precisa da tela de conexão se ainda não apontou o servidor. */
export function needsMobileServerSetup(): boolean {
  return isNativeMobileShell() && !isMobileConnected()
}

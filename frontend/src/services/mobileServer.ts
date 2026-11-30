const STORAGE_KEY = 'smartguard.mobileServerUrl'
export const DEFAULT_MOBILE_SERVER_URL = 'http://100.73.67.50:4173'

export function getSavedMobileServerUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_MOBILE_SERVER_URL
  const saved = window.localStorage.getItem(STORAGE_KEY)?.trim()
  return saved || DEFAULT_MOBILE_SERVER_URL
}

export function saveMobileServerUrl(url: string) {
  window.localStorage.setItem(STORAGE_KEY, normalizeServerUrl(url))
}

export function normalizeServerUrl(raw: string): string {
  let url = raw.trim()
  if (!url) return DEFAULT_MOBILE_SERVER_URL
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`
  return url.replace(/\/+$/, '')
}

export function isNativeMobileShell(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  if (cap?.isNativePlatform?.()) return true
  // Capacitor WebView local
  return window.location.hostname === 'localhost' && window.navigator.userAgent.includes('Android')
}

export function isRemoteSmartGuardHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname
  if (!host || host === 'localhost' || host === '127.0.0.1') return false
  // Já estamos no servidor (LAN/Tailscale)
  return true
}

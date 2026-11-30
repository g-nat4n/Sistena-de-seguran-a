import axios from 'axios'
import { clearToken, getToken } from './tokenStorage'
import { isMobileConnected, isNativeMobileShell, resolveMobileApiBase } from './mobileServer'

function resolveBaseUrl() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('api')
    if (fromQuery) return fromQuery
    const injected = (window as unknown as { __SMARTGUARD_API_BASE_URL__?: string }).__SMARTGUARD_API_BASE_URL__
    if (injected) return injected
    // APK nativo: usa o servidor Tailscale/LAN salvo na tela de conexão
    if (isNativeMobileShell() && isMobileConnected()) {
      return resolveMobileApiBase()
    }
  }
  return import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'
}

export const api = axios.create({
  baseURL: resolveBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

if (typeof window !== 'undefined') {
  const desktop = (window as unknown as {
    smartguardDesktop?: { onConfig?: (cb: (cfg: { apiBaseUrl: string }) => void) => void }
  }).smartguardDesktop
  desktop?.onConfig?.((cfg) => {
    if (cfg?.apiBaseUrl) {
      api.defaults.baseURL = cfg.apiBaseUrl
      ;(window as unknown as { __SMARTGUARD_API_BASE_URL__?: string }).__SMARTGUARD_API_BASE_URL__ = cfg.apiBaseUrl
    }
  })
}

api.interceptors.request.use((config) => {
  // APK: garante a cada request o host Tailscale/LAN salvo (não fica preso em localhost:8080)
  if (isNativeMobileShell() && isMobileConnected()) {
    const mobileBase = resolveMobileApiBase()
    config.baseURL = mobileBase
    api.defaults.baseURL = mobileBase
  }
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken()
    }
    const base = String(error.config?.baseURL || api.defaults.baseURL || '')
    let message =
      error.response?.data?.message ??
      error.message ??
      'Falha ao comunicar com a API'
    if (!error.response) {
      message = `Sem conexão com o servidor (${base || 'API'}). Confira Tailscale e se o PC está com o SmartGuard aberto.`
    }
    return Promise.reject(new Error(message))
  },
)

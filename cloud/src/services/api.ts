import axios from 'axios'
import { clearToken, getToken } from './tokenStorage'

function resolveBaseUrl() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('api')
    if (fromQuery) return fromQuery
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

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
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
      error.response?.data?.message ?? error.message ?? 'Falha ao comunicar com a API'
    if (!error.response) {
      message = `Sem conexão com a API (${base || 'API'}). Confira o backend em profile postgres.`
    }
    return Promise.reject(new Error(message))
  },
)

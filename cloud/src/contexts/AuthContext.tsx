import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchMe, getToken, login as loginRequest, logout as logoutRequest } from '../services/authService'
import type { AuthUser } from '../types/auth'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  hasCloudAccess: boolean
  isOperator: boolean
  isCustomer: boolean
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function toUser(response: {
  userId: number
  name: string
  email: string
  roles: string[] | Set<string>
}): AuthUser {
  return {
    id: response.userId,
    name: response.name,
    email: response.email,
    roles: Array.isArray(response.roles) ? response.roles : [...response.roles],
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function bootstrap() {
      if (!getToken()) {
        setLoading(false)
        return
      }
      try {
        setUser(await fetchMe())
      } catch {
        logoutRequest()
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    void bootstrap()
  }, [])

  const isOperator = Boolean(user?.roles?.some((role) => role === 'ADMIN' || role === 'COMPANY_ADMIN'))
  const isCustomer = Boolean(user?.roles?.includes('CUSTOMER_USER'))
  const hasCloudAccess = isOperator || isCustomer

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      hasCloudAccess,
      isOperator,
      isCustomer,
      async login(email, password) {
        const logged = toUser(await loginRequest(email, password))
        try {
          setUser(await fetchMe())
        } catch {
          setUser(logged)
        }
      },
      logout() {
        logoutRequest()
        setUser(null)
      },
    }),
    [user, loading, hasCloudAccess, isOperator, isCustomer],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider')
  return ctx
}

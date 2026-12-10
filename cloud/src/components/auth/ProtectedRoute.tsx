import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'

export function ProtectedRoute() {
  const { user, loading, hasCloudAccess } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-sg-muted">
        Validando sessão...
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (!hasCloudAccess) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-sg-red">Este usuário não tem acesso ao painel da nuvem.</p>
        <p className="text-xs text-sg-muted">Use ADMIN, COMPANY_ADMIN ou CUSTOMER_USER.</p>
      </div>
    )
  }
  return <Outlet />
}

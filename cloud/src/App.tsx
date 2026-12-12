import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { CloudLayout } from './layouts/CloudLayout'
import { AiRulesPage } from './pages/AiRulesPage'
import { AlertsPage } from './pages/AlertsPage'
import { BillingPage } from './pages/BillingPage'
import { CamerasPage } from './pages/CamerasPage'
import { CustomerAccessPage } from './pages/CustomerAccessPage'
import { CustomersPage } from './pages/CustomersPage'
import { GatewaysPage } from './pages/GatewaysPage'
import { LivePage } from './pages/LivePage'
import { LoginPage } from './pages/LoginPage'
import { MonitoringPage } from './pages/MonitoringPage'
import { NotifyPage } from './pages/NotifyPage'
import { OverviewPage } from './pages/OverviewPage'
import { PlansPage } from './pages/PlansPage'
import { SiteAccessPage } from './pages/SiteAccessPage'
import { StoresPage } from './pages/StoresPage'
import type { ReactNode } from 'react'

function OperatorOnly({ children }: { children: ReactNode }) {
  const { isOperator } = useAuth()
  if (!isOperator) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<CloudLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="cameras" element={<CamerasPage />} />
              <Route path="monitoramento" element={<MonitoringPage />} />
              <Route path="alertas" element={<AlertsPage />} />
              <Route path="ia" element={<AiRulesPage />} />
              <Route path="ao-vivo" element={<LivePage />} />
              <Route path="mensalidades" element={<BillingPage />} />
              <Route path="lojas" element={<StoresPage />} />
              <Route
                path="clientes"
                element={
                  <OperatorOnly>
                    <CustomersPage />
                  </OperatorOnly>
                }
              />
              <Route
                path="planos"
                element={
                  <OperatorOnly>
                    <PlansPage />
                  </OperatorOnly>
                }
              />
              <Route
                path="gateways"
                element={
                  <OperatorOnly>
                    <GatewaysPage />
                  </OperatorOnly>
                }
              />
              <Route
                path="sites/:id"
                element={
                  <OperatorOnly>
                    <SiteAccessPage />
                  </OperatorOnly>
                }
              />
              <Route
                path="notificacoes"
                element={
                  <OperatorOnly>
                    <NotifyPage />
                  </OperatorOnly>
                }
              />
              <Route
                path="acessos"
                element={
                  <OperatorOnly>
                    <CustomerAccessPage />
                  </OperatorOnly>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

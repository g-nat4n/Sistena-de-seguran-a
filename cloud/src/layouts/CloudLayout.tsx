import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity,
  Bell,
  Building2,
  Camera,
  Cloud,
  CreditCard,
  LayoutDashboard,
  MessageCircle,
  Radio,
  Settings2,
  Store,
  Users,
  Video,
} from 'lucide-react'
import { useMemo } from 'react'
import { useAuth } from '../contexts/AuthContext'

export function CloudLayout() {
  const { user, logout, isOperator, isCustomer } = useAuth()

  const navItems = useMemo(() => {
    const common = [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/cameras', label: 'Câmeras', icon: Camera },
      { to: '/monitoramento', label: 'Monitoramento', icon: Activity },
      { to: '/alertas', label: 'Alertas', icon: Bell },
      { to: '/ia', label: 'IA', icon: Settings2 },
      { to: '/ao-vivo', label: 'Ao vivo', icon: Video },
      { to: '/mensalidades', label: 'Mensalidades', icon: CreditCard },
    ]
    if (isCustomer && !isOperator) {
      return [...common, { to: '/lojas', label: 'Minhas lojas', icon: Store }]
    }
    return [
      ...common,
      { to: '/clientes', label: 'Clientes', icon: Users },
      { to: '/planos', label: 'Planos', icon: Building2 },
      { to: '/lojas', label: 'Lojas', icon: Store },
      { to: '/gateways', label: 'Sites / Gateways', icon: Radio },
      { to: '/notificacoes', label: 'Telegram/WhatsApp', icon: MessageCircle },
      { to: '/acessos', label: 'Acessos cliente', icon: Users },
    ]
  }, [isOperator, isCustomer])

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-r border-sg-border bg-[#0a1220]/95">
        <div className="flex h-16 items-center gap-3 border-b border-sg-border px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sg-blue/15 text-sg-blue">
            <Cloud size={18} />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-wide text-sg-text">SmartGuard Cloud</p>
            <p className="text-[11px] text-sg-muted">
              {isCustomer && !isOperator ? 'Portal do cliente' : 'Painel da operadora'}
            </p>
          </div>
        </div>
        <nav className="max-h-[calc(100vh-4rem)] space-y-1 overflow-y-auto p-3">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                  isActive
                    ? 'bg-sg-blue/15 text-sg-text shadow-[inset_0_0_0_1px_rgba(59,130,246,0.35)]'
                    : 'text-sg-muted hover:bg-white/[0.03] hover:text-sg-text'
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-sg-border bg-[#0b1120]/80 px-4 backdrop-blur-md md:px-6">
          <p className="text-sm text-sg-muted">
            {user?.customerName ? `Cliente: ${user.customerName}` : 'Multi-tenant · híbrido edge/nuvem'}
          </p>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-sg-text">{user?.name}</p>
              <p className="text-xs text-sg-muted">{user?.roles?.join(', ')}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted hover:text-sg-text"
            >
              Sair
            </button>
          </div>
        </header>
        <main className="px-4 py-6 md:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

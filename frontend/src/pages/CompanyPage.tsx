import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Building2, Camera, Radio, RefreshCw, Store, Users } from 'lucide-react'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { StatCard } from '../components/ui/StatCard'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../contexts/AuthContext'
import {
  createCompanyStore,
  createCustomer,
  createGateway,
  createPlan,
  fetchCompanyOverview,
  fetchCompanyStores,
  fetchCustomers,
  fetchGateways,
  fetchPlans,
} from '../services/companyService'
import type {
  CompanyOverview,
  CompanyStoreItem,
  CustomerItem,
  GatewayItem,
  PlanItem,
} from '../types/company'

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function statusTone(status: string) {
  if (status === 'ONLINE') return 'text-sg-green'
  if (status === 'PENDING') return 'text-sg-amber'
  return 'text-sg-muted'
}

export function CompanyPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('ADMIN')

  const [overview, setOverview] = useState<CompanyOverview | null>(null)
  const [plans, setPlans] = useState<PlanItem[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [gateways, setGateways] = useState<GatewayItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [planForm, setPlanForm] = useState({
    code: '',
    name: '',
    maxCameras: '4',
    monthlyPrice: '99',
    notes: '',
  })
  const [customerForm, setCustomerForm] = useState({
    name: '',
    document: '',
    email: '',
    phone: '',
    planId: '',
    notes: '',
  })
  const [storeForm, setStoreForm] = useState({
    customerId: '',
    name: '',
    address: '',
    phone: '',
    planId: '',
    maxCameras: '',
  })
  const [gatewayForm, setGatewayForm] = useState({
    customerId: '',
    storeId: '',
    name: '',
    notes: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [ov, pl, cu, st, gw] = await Promise.all([
        fetchCompanyOverview(),
        fetchPlans(),
        fetchCustomers(),
        fetchCompanyStores(),
        fetchGateways(),
      ])
      setOverview(ov)
      setPlans(pl)
      setCustomers(cu)
      setStores(st)
      setGateways(gw)
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Falha ao carregar painel da empresa')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAdmin) void load()
    else setLoading(false)
  }, [isAdmin, load])

  const planOptions = useMemo(
    () => plans.filter((p) => p.active).map((p) => ({ value: String(p.id), label: `${p.name} (${p.maxCameras} cams)` })),
    [plans],
  )
  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers],
  )
  const storeOptions = useMemo(() => {
    const cid = gatewayForm.customerId
    return stores
      .filter((s) => !cid || String(s.customerId ?? '') === cid)
      .map((s) => ({ value: String(s.id), label: s.name }))
  }, [stores, gatewayForm.customerId])

  const run = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true)
    setMessage(null)
    try {
      await fn()
      setMessage(okMsg)
      await load()
    } catch (ex) {
      setMessage(ex instanceof Error ? ex.message : 'Operação falhou')
    } finally {
      setBusy(false)
    }
  }

  if (!isAdmin) {
    return (
      <ErrorState message="Apenas administradores podem acessar o painel da empresa." />
    )
  }

  if (loading) return <LoadingState label="Carregando painel da empresa..." />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Empresa"
        description="Clientes, planos, lojas e gateways da operação multi-loja. Nesta fase, controle local com perfil ADMIN."
        action={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-text"
          >
            <RefreshCw size={14} /> Atualizar
          </button>
        }
      />

      {message ? (
        <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Clientes" value={overview?.customers ?? 0} subtitle={`${overview?.activeCustomers ?? 0} ativos`} icon={Users} accent="blue" />
        <StatCard title="Lojas" value={overview?.stores ?? 0} icon={Store} accent="green" />
        <StatCard title="Câmeras" value={overview?.cameras ?? 0} icon={Camera} accent="amber" />
        <StatCard
          title="Gateways"
          value={overview?.gateways ?? 0}
          subtitle={`${overview?.gatewaysOnline ?? 0} online · ${overview?.gatewaysPending ?? 0} pendentes`}
          icon={Radio}
          accent="blue"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Panel title="Planos" icon={Building2}>
          <form
            className="mb-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              void run(
                () =>
                  createPlan({
                    code: planForm.code,
                    name: planForm.name,
                    maxCameras: Number(planForm.maxCameras) || 1,
                    monthlyPriceCents: Math.round((Number(planForm.monthlyPrice) || 0) * 100),
                    active: true,
                    notes: planForm.notes || undefined,
                  }),
                'Plano criado',
              ).then(() => setPlanForm({ code: '', name: '', maxCameras: '4', monthlyPrice: '99', notes: '' }))
            }}
          >
            <TextField label="Código" value={planForm.code} onChange={(v) => setPlanForm((f) => ({ ...f, code: v }))} required placeholder="COMERCIO_4" />
            <TextField label="Nome" value={planForm.name} onChange={(v) => setPlanForm((f) => ({ ...f, name: v }))} required />
            <TextField label="Máx. câmeras" type="number" value={planForm.maxCameras} onChange={(v) => setPlanForm((f) => ({ ...f, maxCameras: v }))} required />
            <TextField label="Preço mensal (R$)" type="number" value={planForm.monthlyPrice} onChange={(v) => setPlanForm((f) => ({ ...f, monthlyPrice: v }))} required />
            <div className="sm:col-span-2">
              <TextField label="Notas" value={planForm.notes} onChange={(v) => setPlanForm((f) => ({ ...f, notes: v }))} />
            </div>
            <button disabled={busy} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
              Criar plano
            </button>
          </form>
          <Table>
            {plans.map((p) => (
              <tr key={p.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{p.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{p.code}</td>
                <td className="py-2 pr-3 text-sg-muted">{p.maxCameras} cams</td>
                <td className="py-2 text-sg-muted">{formatPrice(p.monthlyPriceCents)}</td>
              </tr>
            ))}
          </Table>
        </Panel>

        <Panel title="Clientes" icon={Users}>
          <form
            className="mb-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              void run(
                () =>
                  createCustomer({
                    name: customerForm.name,
                    document: customerForm.document || undefined,
                    email: customerForm.email || undefined,
                    phone: customerForm.phone || undefined,
                    planId: customerForm.planId ? Number(customerForm.planId) : null,
                    active: true,
                    notes: customerForm.notes || undefined,
                  }),
                'Cliente criado',
              ).then(() => setCustomerForm({ name: '', document: '', email: '', phone: '', planId: '', notes: '' }))
            }}
          >
            <TextField label="Nome" value={customerForm.name} onChange={(v) => setCustomerForm((f) => ({ ...f, name: v }))} required />
            <SelectField
              label="Plano"
              value={customerForm.planId}
              onChange={(v) => setCustomerForm((f) => ({ ...f, planId: v }))}
              options={planOptions}
              allowEmpty
              emptyLabel="Sem plano"
            />
            <TextField label="Documento" value={customerForm.document} onChange={(v) => setCustomerForm((f) => ({ ...f, document: v }))} />
            <TextField label="Telefone" value={customerForm.phone} onChange={(v) => setCustomerForm((f) => ({ ...f, phone: v }))} />
            <TextField label="E-mail" value={customerForm.email} onChange={(v) => setCustomerForm((f) => ({ ...f, email: v }))} />
            <TextField label="Notas" value={customerForm.notes} onChange={(v) => setCustomerForm((f) => ({ ...f, notes: v }))} />
            <button disabled={busy} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
              Criar cliente
            </button>
          </form>
          <Table>
            {customers.map((c) => (
              <tr key={c.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{c.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{c.planName ?? '—'}</td>
                <td className="py-2 pr-3 text-sg-muted">{c.storeCount} lojas</td>
                <td className="py-2 text-sg-muted">{c.active ? 'Ativo' : 'Inativo'}</td>
              </tr>
            ))}
          </Table>
        </Panel>

        <Panel title="Lojas" icon={Store}>
          <form
            className="mb-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!storeForm.customerId) return
              void run(
                () =>
                  createCompanyStore({
                    customerId: Number(storeForm.customerId),
                    name: storeForm.name,
                    address: storeForm.address || undefined,
                    phone: storeForm.phone || undefined,
                    planId: storeForm.planId ? Number(storeForm.planId) : null,
                    maxCameras: storeForm.maxCameras ? Number(storeForm.maxCameras) : null,
                  }),
                'Loja criada',
              ).then(() => setStoreForm({ customerId: '', name: '', address: '', phone: '', planId: '', maxCameras: '' }))
            }}
          >
            <SelectField
              label="Cliente"
              value={storeForm.customerId}
              onChange={(v) => setStoreForm((f) => ({ ...f, customerId: v }))}
              options={customerOptions}
              allowEmpty
              emptyLabel="Selecione"
            />
            <TextField label="Nome da loja" value={storeForm.name} onChange={(v) => setStoreForm((f) => ({ ...f, name: v }))} required />
            <TextField label="Endereço" value={storeForm.address} onChange={(v) => setStoreForm((f) => ({ ...f, address: v }))} />
            <TextField label="Telefone" value={storeForm.phone} onChange={(v) => setStoreForm((f) => ({ ...f, phone: v }))} />
            <SelectField
              label="Plano (opcional)"
              value={storeForm.planId}
              onChange={(v) => setStoreForm((f) => ({ ...f, planId: v }))}
              options={planOptions}
              allowEmpty
              emptyLabel="Herdar do cliente"
            />
            <TextField label="Máx. câmeras" type="number" value={storeForm.maxCameras} onChange={(v) => setStoreForm((f) => ({ ...f, maxCameras: v }))} hint="Vazio = plano" />
            <button disabled={busy || !storeForm.customerId} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
              Criar loja
            </button>
          </form>
          <Table>
            {stores.map((s) => (
              <tr key={s.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{s.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{s.customerName ?? '—'}</td>
                <td className="py-2 pr-3 text-sg-muted">{s.planName ?? '—'}</td>
                <td className="py-2 text-sg-muted">
                  {s.cameraCount}/{s.maxCameras ?? '∞'}
                </td>
              </tr>
            ))}
          </Table>
        </Panel>

        <Panel title="Gateways" icon={Radio}>
          <form
            className="mb-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!gatewayForm.customerId) return
              void run(
                () =>
                  createGateway({
                    customerId: Number(gatewayForm.customerId),
                    storeId: gatewayForm.storeId ? Number(gatewayForm.storeId) : null,
                    name: gatewayForm.name,
                    notes: gatewayForm.notes || undefined,
                  }),
                'Gateway registrado (chave gerada)',
              ).then(() => setGatewayForm({ customerId: '', storeId: '', name: '', notes: '' }))
            }}
          >
            <SelectField
              label="Cliente"
              value={gatewayForm.customerId}
              onChange={(v) => setGatewayForm((f) => ({ ...f, customerId: v, storeId: '' }))}
              options={customerOptions}
              allowEmpty
              emptyLabel="Selecione"
            />
            <SelectField
              label="Loja (opcional)"
              value={gatewayForm.storeId}
              onChange={(v) => setGatewayForm((f) => ({ ...f, storeId: v }))}
              options={storeOptions}
              allowEmpty
              emptyLabel="Sem loja"
            />
            <TextField label="Nome do gateway" value={gatewayForm.name} onChange={(v) => setGatewayForm((f) => ({ ...f, name: v }))} required />
            <TextField label="Notas" value={gatewayForm.notes} onChange={(v) => setGatewayForm((f) => ({ ...f, notes: v }))} />
            <button disabled={busy || !gatewayForm.customerId} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
              Registrar gateway
            </button>
          </form>
          <Table>
            {gateways.map((g) => (
              <tr key={g.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{g.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{g.customerName}</td>
                <td className={`py-2 pr-3 ${statusTone(g.status)}`}>{g.status}</td>
                <td className="py-2 font-mono text-[11px] text-sg-muted" title={g.deviceKey}>
                  {g.deviceKey.slice(0, 10)}…
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      </section>
    </div>
  )
}

function Panel({ title, icon: Icon, children }: { title: string; icon: typeof Building2; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Icon size={16} className="text-sg-blue" />
        <h2 className="font-display text-lg font-semibold text-sg-text">{title}</h2>
      </div>
      {children}
    </div>
  )
}

function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CreditCard, MapPinned, RefreshCw, Video } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import {
  fetchCompanyAlerts,
  fetchCompanyCameras,
  fetchGateways,
  fetchInvoices,
  fetchSubscriptions,
} from '../../services/companyService'
import { updateAlertStatus } from '../../services/cameraSetupService'
import type { CompanyAlertItem, CompanyCameraItem, GatewayItem, InvoiceItem, SubscriptionItem } from '../../types/company'
import type { AlertStatusValue } from '../../types/setup'

const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataCurta = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—')
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const STATUS_ALERTA: Record<string, string> = {
  NEW: 'Novo',
  UNDER_REVIEW: 'Em análise',
  CONFIRMED: 'Verdadeiro',
  DISCARDED: 'Alarme falso',
}
const STATUS_FATURA: Record<string, string> = { PAID: 'Paga', OPEN: 'Em aberto', OVERDUE: 'Atrasada', CANCELLED: 'Cancelada' }

function valueOr<T>(r: PromiseSettledResult<T>, fallback: T): T {
  return r.status === 'fulfilled' ? r.value : fallback
}

/**
 * Início da área do cliente (issue P8): em 3 segundos o cliente vê se está tudo funcionando,
 * as câmeras, os últimos alertas (com avaliação) e o plano. Os dados já vêm filtrados
 * pelo backend para o CUSTOMER_USER (assertCustomerAccess).
 */
export function CustomerHome() {
  const { user } = useAuth()
  const [cameras, setCameras] = useState<CompanyCameraItem[]>([])
  const [gateways, setGateways] = useState<GatewayItem[]>([])
  const [alerts, setAlerts] = useState<CompanyAlertItem[]>([])
  const [subs, setSubs] = useState<SubscriptionItem[]>([])
  const [invoices, setInvoices] = useState<InvoiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    const [c, g, a, s, i] = await Promise.allSettled([
      fetchCompanyCameras(),
      fetchGateways(),
      fetchCompanyAlerts(undefined, 5),
      fetchSubscriptions(),
      fetchInvoices(),
    ])
    setCameras(valueOr(c, []))
    setGateways(valueOr(g, []))
    setAlerts(valueOr(a, []))
    setSubs(valueOr(s, []))
    setInvoices(valueOr(i, []))
    if ([c, g, a, s, i].some((r) => r.status === 'rejected')) setMessage('Parte das informações não carregou. Tente atualizar.')
    else setMessage(null)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [])

  const avaliar = async (alert: CompanyAlertItem, status: AlertStatusValue) => {
    try {
      await updateAlertStatus(alert.id, status, status === 'DISCARDED' ? 'Marcado como alarme falso pelo cliente' : 'Confirmado pelo cliente')
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, status } : a)))
      setMessage(status === 'DISCARDED' ? 'Obrigado. Vamos revisar a zona e a sensibilidade dessa câmera.' : 'Obrigado. Isso confirma que a IA acertou.')
    } catch (ex) {
      setMessage(ex instanceof Error ? ex.message : 'Não foi possível salvar a avaliação.')
    }
  }

  const online = cameras.filter((c) => c.online).length
  const gwOffline = gateways.filter((g) => g.status !== 'ONLINE').length
  const semCameras = !loading && cameras.length === 0
  const tudoOk = !semCameras && online === cameras.length && gwOffline === 0
  const assinatura = subs.find((s) => s.status !== 'CANCELLED') ?? subs[0]
  const faturas = [...invoices].sort((a, b) => b.dueAt.localeCompare(a.dueAt)).slice(0, 3)

  const status = loading
    ? { titulo: 'Verificando…', texto: 'Consultando câmeras e gateway.', tom: 'border-sg-border bg-sg-card', dot: 'bg-sg-muted' }
    : semCameras
      ? { titulo: 'Instalação em andamento', texto: 'Ainda não há câmeras ligadas na sua conta.', tom: 'border-sg-blue/40 bg-sg-blue/10', dot: 'bg-sg-blue' }
      : tudoOk
        ? {
            titulo: 'Tudo funcionando',
            texto: `${online} de ${cameras.length} câmeras com imagem${gateways.length ? ' · gateway online' : ''}.`,
            tom: 'border-sg-green/40 bg-sg-green/10',
            dot: 'bg-sg-green',
          }
        : {
            titulo: 'Atenção em alguma câmera',
            texto: `${online} de ${cameras.length} câmeras com imagem${gwOffline ? ' · gateway sem conexão' : ''}. Nossa equipe já é avisada.`,
            tom: 'border-sg-amber/50 bg-sg-amber/10',
            dot: 'bg-sg-amber',
          }

  const atalhos = [
    { to: '/ao-vivo', label: 'Ao vivo', icon: Video },
    { to: '/alertas', label: 'Ocorrências', icon: Bell },
    { to: '/ia', label: 'Zonas e horários', icon: MapPinned },
    { to: '/mensalidades', label: 'Meu plano', icon: CreditCard },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-sg-text md:text-3xl">
            Olá{user?.customerName ? `, ${user.customerName}` : user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 text-sm text-sg-muted">Suas câmeras, seus alertas e seu plano.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-text"
        >
          <RefreshCw size={14} /> Atualizar
        </button>
      </div>

      <div className={`flex items-center gap-4 rounded-2xl border p-5 ${status.tom}`} role="status">
        <span className={`h-4 w-4 shrink-0 rounded-full ${status.dot} ring-4 ring-white/5`} />
        <div>
          <p className="font-display text-xl font-bold text-sg-text">{status.titulo}</p>
          <p className="text-sm text-sg-muted">{status.texto}</p>
        </div>
      </div>

      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Atalhos">
        {atalhos.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-12 items-center gap-2 rounded-xl border border-sg-border bg-sg-card/90 px-3 py-3 text-sm font-semibold text-sg-text hover:border-sg-blue"
          >
            <Icon size={16} className="text-sg-blue" /> {label}
          </Link>
        ))}
      </nav>

      <section>
        <h2 className="mb-2 font-display text-lg font-semibold text-sg-text">Suas câmeras</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cameras.map((c) => (
            <article key={c.id} className="overflow-hidden rounded-xl border border-sg-border bg-sg-card/90">
              {c.snapshotUrl ? (
                <img src={c.snapshotUrl} alt={`Imagem da câmera ${c.name}`} className="aspect-video w-full bg-black object-cover" />
              ) : (
                <div className="grid aspect-video w-full place-items-center bg-[#05080f] text-xs text-sg-muted">sem foto ainda</div>
              )}
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="truncate font-semibold text-sg-text">{c.name}</span>
                <span className={`shrink-0 text-xs font-semibold ${c.online ? 'text-sg-green' : 'text-sg-amber'}`}>
                  {c.online ? 'Com imagem' : 'Sem imagem'}
                </span>
              </div>
            </article>
          ))}
          {semCameras ? <p className="text-sm text-sg-muted">Nenhuma câmera cadastrada ainda.</p> : null}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-semibold text-sg-text">Últimos alertas</h2>
        <div className="space-y-2">
          {alerts.map((a) => {
            const aberto = a.status === 'NEW' || a.status === 'UNDER_REVIEW'
            return (
              <article key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-3">
                {a.evidenceUrl ? (
                  <img src={a.evidenceUrl} alt="" className="h-16 w-28 shrink-0 rounded-md border border-sg-border object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sg-text">{a.typeLabel}</p>
                  <p className="text-xs text-sg-muted">
                    {a.cameraName} · {quando(a.occurredAt)}
                  </p>
                </div>
                {aberto ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void avaliar(a, 'CONFIRMED')}
                      className="min-h-10 rounded-lg border border-sg-border px-3 text-sm text-sg-text hover:border-sg-green"
                    >
                      Verdadeiro
                    </button>
                    <button
                      type="button"
                      onClick={() => void avaliar(a, 'DISCARDED')}
                      className="min-h-10 rounded-lg border border-sg-border px-3 text-sm text-sg-red hover:border-sg-red"
                    >
                      Alarme falso
                    </button>
                  </div>
                ) : (
                  <span className={`text-xs font-semibold ${a.status === 'DISCARDED' ? 'text-sg-red' : 'text-sg-green'}`}>
                    {STATUS_ALERTA[a.status] ?? a.status}
                  </span>
                )}
              </article>
            )
          })}
          {!loading && !alerts.length ? <p className="text-sm text-sg-muted">Nenhum alerta ainda.</p> : null}
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <article className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
          <h2 className="font-display text-lg font-semibold text-sg-text">Meu plano</h2>
          {assinatura ? (
            <>
              <p className="mt-2 font-display text-2xl font-bold text-sg-text">
                {brl(assinatura.monthlyPriceCents)}
                <span className="text-sm font-normal text-sg-muted">/mês</span>
              </p>
              <p className="text-sm text-sg-muted">
                {assinatura.planName} · próximo vencimento {dataCurta(assinatura.nextDueAt)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-sg-muted">Nenhuma assinatura ativa.</p>
          )}
        </article>
        <article className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
          <h2 className="font-display text-lg font-semibold text-sg-text">Cobranças</h2>
          <ul className="mt-2 divide-y divide-sg-border/60 text-sm">
            {faturas.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 py-2">
                <span className="text-sg-muted">{dataCurta(f.dueAt)}</span>
                <span className="text-sg-text">{brl(f.amountCents)}</span>
                <span className={`text-xs font-semibold ${f.status === 'PAID' ? 'text-sg-green' : f.status === 'OVERDUE' ? 'text-sg-red' : 'text-sg-amber'}`}>
                  {STATUS_FATURA[f.status] ?? f.status}
                </span>
              </li>
            ))}
            {!faturas.length ? <li className="py-2 text-sg-muted">Nenhuma cobrança ainda.</li> : null}
          </ul>
        </article>
      </section>
    </div>
  )
}

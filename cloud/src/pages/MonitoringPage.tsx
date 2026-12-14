import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LiveMjpegPlayer } from '../components/cameras/LiveMjpegPlayer'
import { Badge } from '../components/ui/Badge'
import { PageHeader } from '../components/ui/PageHeader'
import { useWorkspace } from '../contexts/WorkspaceContext'
import { fetchMonitoring } from '../services/companyService'
import type { MonitoringItem } from '../types/company'

function tone(status: string) {
  if (status === 'ONLINE' || status === 'CONNECTED') return 'border-sg-green/40 text-sg-green'
  if (status === 'PENDING' || status === 'MAINTENANCE') return 'border-sg-amber/40 text-sg-amber'
  return 'border-sg-border text-sg-muted'
}

export function MonitoringPage() {
  const { customerId, customerName } = useWorkspace()
  const [items, setItems] = useState<MonitoringItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (customerId == null) {
      setItems([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setItems(await fetchMonitoring(customerId))
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Falha')
    } finally {
      setLoading(false)
    }
  }, [customerId])

  useEffect(() => {
    void load()
    if (customerId == null) return
    const id = window.setInterval(() => {
      void fetchMonitoring(customerId).then(setItems).catch(() => undefined)
    }, 1500)
    return () => window.clearInterval(id)
  }, [load, customerId])

  const cameras = items.filter((i) => i.kind === 'CAMERA')
  const gateways = items.filter((i) => i.kind === 'GATEWAY')
  const onlineCams = cameras.filter((c) => c.status === 'ONLINE' || c.status === 'CONNECTED').length
  const onlineGw = gateways.filter((g) => g.status === 'ONLINE').length

  return (
    <div className="space-y-6">
      <PageHeader
        title={customerName ? `Monitoramento · ${customerName}` : 'Monitoramento'}
        description={
          customerName
            ? `Grade de câmeras e gateways da empresa ${customerName}.`
            : 'Selecione uma empresa no topo para ver a grade.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {customerName ? <Badge tone="blue">{customerName}</Badge> : null}
            <Badge tone="green">
              {onlineCams}/{cameras.length} câmeras
            </Badge>
            <Badge tone={onlineGw > 0 ? 'green' : 'amber'}>
              {onlineGw}/{gateways.length} gateways
            </Badge>
            <button
              type="button"
              onClick={() => void load()}
              disabled={customerId == null}
              className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted hover:text-sg-text disabled:opacity-50"
            >
              Atualizar
            </button>
          </div>
        }
      />

      <div className="rounded-xl border border-sg-blue/25 bg-sg-blue/5 px-4 py-3 text-sm text-sg-muted">
        Gateway <strong className="text-sg-text">ONLINE</strong> = heartbeat recente (~90s). Preview de vídeo no
        painel depende do PC publicar snapshot/HLS; o RTSP em si roda só na loja.
      </div>

      {error ? <p className="text-sm text-sg-red">{error}</p> : null}
      {loading && !items.length ? <p className="text-sm text-sg-muted">Carregando grade de monitoramento...</p> : null}

      {!loading && items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-sg-border p-8 text-center text-sm text-sg-muted">
          Nada na grade ainda. Cadastre{' '}
          <Link to="/cameras" className="text-sg-blue hover:underline">
            câmeras
          </Link>{' '}
          e{' '}
          <Link to="/gateways" className="text-sg-blue hover:underline">
            gateways
          </Link>
          .
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const openTo = item.kind === 'GATEWAY' ? `/sites/${item.id}` : `/monitoramento/${item.id}`
            return (
              <article
                key={`${item.kind}-${item.id}`}
                className={`overflow-hidden rounded-xl border bg-sg-card/90 transition hover:border-sg-blue/40 ${tone(item.status)}`}
              >
                <div className="relative aspect-video bg-black/40">
                  {item.kind === 'CAMERA' ? (
                    <LiveMjpegPlayer
                      cameraId={item.id}
                      cameraName={item.name}
                      fallbackUrl={
                        item.previewUrl
                          ? `${item.previewUrl}${item.previewUrl.includes('?') ? '&' : '?'}t=${encodeURIComponent(item.lastSeenAt || String(Date.now()))}`
                          : null
                      }
                      className="h-full w-full object-cover opacity-90"
                    />
                  ) : item.previewUrl ? (
                    <img
                      src={`${item.previewUrl}${item.previewUrl.includes('?') ? '&' : '?'}t=${encodeURIComponent(item.lastSeenAt || String(Date.now()))}`}
                      alt=""
                      className="h-full w-full object-cover opacity-90"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-sg-muted">Sem preview</div>
                  )}
                  <div className="absolute left-3 top-3">
                    <Badge tone={item.status === 'ONLINE' || item.status === 'CONNECTED' ? 'green' : item.status === 'MAINTENANCE' || item.status === 'PENDING' ? 'amber' : 'neutral'}>
                      {item.status}
                    </Badge>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                    <p className="font-display text-sm font-semibold text-white">{item.name}</p>
                    <p className="text-xs text-slate-300">
                      {item.customerName ?? '—'} · {item.storeName ?? 'sem loja'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-sg-muted">{item.kind}</p>
                  <Link
                    to={openTo}
                    className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-text transition hover:border-sg-blue hover:text-sg-blue"
                  >
                    Abrir
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import {
  fetchGateways,
  fetchRemoteAlerts,
  fetchRemoteCameras,
  testGatewayHealth,
} from '../services/companyService'
import type { GatewayHealthResult, GatewayItem, GatewayRemoteAlert, GatewayRemoteCamera } from '../types/company'

function statusTone(status: string) {
  if (status === 'ONLINE') return 'text-sg-green'
  if (status === 'PENDING') return 'text-sg-amber'
  return 'text-sg-muted'
}

export function SiteAccessPage() {
  const { id } = useParams()
  const gatewayId = Number(id)
  const [gateway, setGateway] = useState<GatewayItem | null>(null)
  const [cameras, setCameras] = useState<GatewayRemoteCamera[]>([])
  const [alerts, setAlerts] = useState<GatewayRemoteAlert[]>([])
  const [health, setHealth] = useState<GatewayHealthResult | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loadMeta = async () => {
    const list = await fetchGateways()
    const found = list.find((g) => g.id === gatewayId) || null
    setGateway(found)
  }

  const loadRemote = async () => {
    const [cams, al] = await Promise.all([fetchRemoteCameras(gatewayId), fetchRemoteAlerts(gatewayId)])
    setCameras(cams)
    setAlerts(al)
  }

  useEffect(() => {
    if (!Number.isFinite(gatewayId)) {
      setMessage('Gateway inválido')
      return
    }
    void loadMeta().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [gatewayId])

  return (
    <div className="space-y-6">
      <PageHeader
        title={gateway ? `Site · ${gateway.name}` : 'Acesso ao site'}
        description="Status do PC SmartGuard pela VPN MikroTik, câmeras remotas e links de preview (MediaMTX/WHEP)."
      />

      <div className="flex flex-wrap gap-2">
        <Link to="/gateways" className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted">
          ← Gateways
        </Link>
        <button
          type="button"
          disabled={busy || !gateway}
          className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-text disabled:opacity-50"
          onClick={() => {
            setBusy(true)
            setMessage(null)
            void testGatewayHealth(gatewayId)
              .then(async (h) => {
                setHealth(h)
                setMessage(h.online ? `Conexão OK (${h.latencyMs ?? '?'} ms)` : h.message)
                await loadMeta()
              })
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha no health'))
              .finally(() => setBusy(false))
          }}
        >
          Testar conexão
        </button>
        <button
          type="button"
          disabled={busy || !gateway}
          className="rounded-lg bg-sg-blue px-3 py-1.5 text-xs text-white disabled:opacity-50"
          onClick={() => {
            setBusy(true)
            setMessage(null)
            void loadRemote()
              .then(() => setMessage('Dados remotos atualizados'))
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha ao ler o site'))
              .finally(() => setBusy(false))
          }}
        >
          Carregar câmeras / alertas
        </button>
      </div>

      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      {gateway ? (
        <section className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className={`text-sm font-medium ${statusTone(gateway.status)}`}>{gateway.status}</p>
            <p className="text-xs text-sg-muted">{gateway.gatewayType || 'GENERIC'}</p>
            {health ? (
              <p className="text-xs text-sg-muted">
                último teste: {health.online ? 'online' : 'offline'}
                {health.latencyMs != null ? ` · ${health.latencyMs} ms` : ''}
              </p>
            ) : null}
          </div>
          <p className="mt-2 break-all text-xs text-sg-muted">API {gateway.apiBaseUrl || '—'}</p>
          <p className="mt-1 break-all text-xs text-sg-muted">Viewer {gateway.viewerBaseUrl || '—'}</p>
          {gateway.publicHost ? <p className="mt-1 break-all text-xs text-sg-muted">Host {gateway.publicHost}</p> : null}
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-sg-text">Câmeras remotas</h2>
        {cameras.length === 0 ? (
          <p className="text-sm text-sg-muted">Nenhuma câmera carregada. Use “Carregar câmeras / alertas”.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cameras.map((cam) => (
              <article key={cam.id} className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
                <p className="font-medium text-sg-text">{cam.name}</p>
                <p className="mt-1 text-xs text-sg-muted">{cam.identifier}</p>
                <p className={`mt-2 text-xs ${cam.online ? 'text-sg-green' : 'text-sg-muted'}`}>
                  {cam.online ? 'ONLINE' : cam.status || 'OFFLINE'}
                  {cam.streamState ? ` · ${cam.streamState}` : ''}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {cam.viewerUrl ? (
                    <a
                      href={cam.viewerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-sg-border px-2.5 py-1 text-xs text-sg-blue"
                    >
                      Preview
                    </a>
                  ) : null}
                  {cam.whepUrl ? (
                    <a
                      href={cam.whepUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-sg-border px-2.5 py-1 text-xs text-sg-muted"
                    >
                      WHEP
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-sg-text">Alertas do site</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-sg-muted">Nenhum alerta remoto carregado.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90 p-4">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-sg-muted">
                <tr>
                  <th className="pb-2 pr-3">Quando</th>
                  <th className="pb-2 pr-3">Tipo</th>
                  <th className="pb-2 pr-3">Câmera</th>
                  <th className="pb-2">Descrição</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => (
                  <tr key={a.id} className="border-t border-sg-border/60">
                    <td className="py-2 pr-3 text-xs text-sg-muted">
                      {a.occurredAt ? new Date(a.occurredAt).toLocaleString('pt-BR') : '—'}
                    </td>
                    <td className="py-2 pr-3 text-sg-text">{a.type || '—'}</td>
                    <td className="py-2 pr-3 text-sg-muted">{a.cameraName || '—'}</td>
                    <td className="py-2 text-sg-muted">{a.description || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

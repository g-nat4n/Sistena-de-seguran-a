import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { PageHeader } from '../components/ui/PageHeader'
import { useWorkspace } from '../contexts/WorkspaceContext'
import { fetchCompanyAlerts, fetchCompanyCamera } from '../services/companyService'
import type { CompanyAlertItem, CompanyCameraItem } from '../types/company'

function ageSeconds(iso?: string | null) {
  if (!iso) return null
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return null
  return Math.max(0, Math.round((Date.now() - t) / 1000))
}

export function CameraDetailPage() {
  const { id } = useParams()
  const { customerId } = useWorkspace()
  const cameraId = Number(id)
  const [camera, setCamera] = useState<CompanyCameraItem | null>(null)
  const [alerts, setAlerts] = useState<CompanyAlertItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!Number.isFinite(cameraId)) {
      setError('Câmera inválida')
      setLoading(false)
      return
    }

    let cancelled = false
    const load = async (initial: boolean) => {
      if (initial) setLoading(true)
      setError(null)
      try {
        const [cam, allAlerts] = await Promise.all([
          fetchCompanyCamera(cameraId),
          fetchCompanyAlerts(customerId ?? undefined, 100),
        ])
        if (cancelled) return
        setCamera(cam)
        setAlerts(allAlerts.filter((a) => a.cameraId === cameraId))
        setTick((n) => n + 1)
      } catch (ex) {
        if (!cancelled) setError(ex instanceof Error ? ex.message : 'Câmera não encontrada')
      } finally {
        if (!cancelled && initial) setLoading(false)
      }
    }

    void load(true)
    const timer = window.setInterval(() => void load(false), 1000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [cameraId, customerId])

  const staleSec = useMemo(() => ageSeconds(camera?.lastSeenAt), [camera?.lastSeenAt, tick])

  if (loading) return <p className="text-sm text-sg-muted">Carregando câmera...</p>
  if (error || !camera) {
    return (
      <div>
        <Link to="/monitoramento" className="mb-4 inline-flex items-center gap-2 text-sm text-sg-muted hover:text-sg-blue">
          <ArrowLeft size={16} /> Voltar ao monitoramento
        </Link>
        <p className="text-sm text-sg-red">{error ?? 'Câmera não encontrada'}</p>
      </div>
    )
  }

  const previewBase = camera.snapshotUrl || camera.demoMediaUrl || camera.hlsUrl
  const preview =
    previewBase && !previewBase.includes('.m3u8')
      ? `${previewBase}${previewBase.includes('?') ? '&' : '?'}t=${encodeURIComponent(`${camera.lastSeenAt || ''}-${tick}`)}`
      : previewBase
  const stale = staleSec != null && staleSec > 12

  return (
    <div>
      <Link to="/monitoramento" className="mb-4 inline-flex items-center gap-2 text-sm text-sg-muted hover:text-sg-blue">
        <ArrowLeft size={16} /> Voltar ao monitoramento
      </Link>

      <PageHeader
        title={camera.name}
        description={camera.description || 'Visualização individual da câmera na nuvem.'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={camera.online || camera.status === 'ONLINE' ? 'green' : 'red'}>{camera.status}</Badge>
            <Badge tone="neutral">Stream: {camera.streamState || 'IDLE'}</Badge>
            {stale ? <Badge tone="amber">Frame parado · {staleSec}s</Badge> : <Badge tone="green">Preview ao vivo</Badge>}
          </div>
        }
      />

      <div
        className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
          stale
            ? 'border-sg-amber/40 bg-sg-amber/10 text-sg-muted'
            : 'border-sg-blue/25 bg-sg-blue/5 text-sg-muted'
        }`}
      >
        {stale
          ? `Último frame há ${staleSec}s — o PC da loja não está enviando snapshots novos (Gateway → Nuvem / Vision).`
          : 'Preview por snapshots (~1–1,5s). Ainda não é stream contínuo — RTSP fluido fica no app da loja.'}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="overflow-hidden rounded-xl border border-sg-border bg-sg-card">
          {preview ? (
            preview.includes('.m3u8') ? (
              <div className="flex aspect-video flex-col items-center justify-center gap-2 p-4 text-sm text-sg-muted">
                <p>Stream HLS disponível</p>
                <a href={preview} className="text-sg-blue underline break-all" target="_blank" rel="noreferrer">
                  {preview}
                </a>
              </div>
            ) : (
              <img
                key={`${camera.snapshotUrl}-${tick}`}
                src={preview}
                alt={camera.name}
                className="aspect-video w-full object-cover"
              />
            )
          ) : (
            <div className="flex aspect-video items-center justify-center text-sg-muted">
              Sem preview — aguardando snapshot do gateway ou mídia demo
            </div>
          )}
          <div className="border-t border-sg-border px-4 py-3 text-xs text-sg-muted">
            {camera.identifier} · {camera.type}
            {camera.lastSeenAt ? ` · visto ${new Date(camera.lastSeenAt).toLocaleString('pt-BR')}` : ''}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
            <p className="text-xs uppercase tracking-wide text-sg-muted">Local</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-sg-text">
              <MapPin size={14} className="text-sg-blue" />
              {camera.location}
            </p>
            <p className="mt-3 text-xs text-sg-muted">
              {camera.customerName ?? '—'} · {camera.storeName ?? 'sem loja'}
            </p>
          </div>

          <div className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Alertas desta câmera</h2>
              <Link to="/alertas" className="text-xs text-sg-blue hover:underline">
                Ver todos
              </Link>
            </div>
            {alerts.length === 0 ? (
              <p className="text-sm text-sg-muted">Nenhum alerta nesta câmera ainda.</p>
            ) : (
              <div className="space-y-2">
                {alerts.slice(0, 8).map((a) => (
                  <article key={a.id} className="rounded-lg border border-sg-border/70 bg-black/20 px-3 py-2">
                    <p className="text-sm font-medium text-sg-text">{a.typeLabel}</p>
                    <p className="text-xs text-sg-muted">{new Date(a.occurredAt).toLocaleString('pt-BR')}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

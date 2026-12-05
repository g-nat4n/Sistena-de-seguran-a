import { ArrowLeft, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DeviceCameraPanel } from '../components/cameras/DeviceCameraPanel'
import { RtspConfigPanel } from '../components/cameras/RtspConfigPanel'
import { RtspLivePreview } from '../components/cameras/RtspLivePreview'
import { ZoneEditorPanel } from '../components/cameras/ZoneEditorPanel'
import { Badge } from '../components/ui/Badge'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { fetchCameraById } from '../services/cameraService'
import type { Camera } from '../types/camera'
import { cameraTypeLabel, formatDateTime, statusLabel, streamStateLabel } from '../utils/labels'

export function CameraDetailPage() {
  const { id } = useParams()
  const [camera, setCamera] = useState<Camera | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [useDevice, setUseDevice] = useState(false)

  useEffect(() => {
    async function load() {
      if (!id) return
      setLoading(true)
      setError(null)
      try {
        setCamera(await fetchCameraById(Number(id)))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Câmera não encontrada')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [id])

  if (loading) return <LoadingState />
  if (error || !camera) return <ErrorState message={error ?? 'Câmera não encontrada'} />

  return (
    <div>
      <Link to="/monitoramento" className="mb-4 inline-flex items-center gap-2 text-sm text-sg-muted hover:text-sg-blue">
        <ArrowLeft size={16} /> Voltar ao monitoramento
      </Link>

      <PageHeader
        title={camera.name}
        description={camera.description || 'Visualização individual da câmera.'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={camera.status === 'ONLINE' ? 'green' : 'red'}>{statusLabel(camera.status)}</Badge>
            <Badge tone={camera.streamState === 'CONNECTED' ? 'green' : 'neutral'}>
              Stream: {streamStateLabel(camera.streamState ?? 'IDLE')}
            </Badge>
            <button
              type="button"
              onClick={() => setUseDevice((prev) => !prev)}
              className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted hover:text-sg-text"
            >
              {useDevice ? 'Ver mídia demo' : 'Usar câmera deste dispositivo'}
            </button>
          </div>
        }
      />

      <div className="mb-4">
        <RtspConfigPanel camera={camera} onUpdated={setCamera} />
      </div>

      {useDevice ? (
        <DeviceCameraPanel linkedCameraId={camera.id} linkedCameraName={camera.name} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
          <div className="overflow-hidden rounded-xl border border-sg-border bg-sg-card">
            {camera.streamState === 'CONNECTED' || camera.rtspConfigured ? (
              <RtspLivePreview
                cameraId={camera.id}
                cameraName={camera.name}
                connected={camera.streamState === 'CONNECTED'}
                remoteViewerUrl={camera.remoteViewerUrl}
              />
            ) : camera.demoMediaUrl ? (
              <img
                src={camera.demoMediaUrl}
                alt={`Demo ${camera.name}`}
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="flex aspect-video items-center justify-center text-sg-muted">
                Sem preview — conecte o RTSP acima
              </div>
            )}
            <div className="border-t border-sg-border px-4 py-3 text-xs text-sg-muted">
              Preview ao vivo do RTSP. O Vision analisa o mesmo stream e gera alertas com evidência ·{' '}
              {formatDateTime(camera.updatedAt)}
            </div>
          </div>

          <aside className="space-y-3 rounded-xl border border-sg-border bg-sg-card p-4">
            <Info label="Identificação" value={camera.identifier} />
            <Info label="Localização" value={camera.location} icon />
            <Info label="Tipo" value={cameraTypeLabel(camera.type)} />
            <Info label="RTSP configurado" value={camera.rtspConfigured ? 'Sim' : 'Não'} />
            <Info label="Host" value={camera.rtspHost ?? '—'} />
            <p className="rounded-lg border border-dashed border-sg-border p-3 text-xs text-sg-muted">
              Configure o RTSP Intelbras acima, teste a conexão e inicie o stream. O modo simulado e a câmera do
              dispositivo continuam disponíveis.
            </p>
          </aside>
        </div>
      )}

      {!useDevice ? (
        <div className="mt-4">
          <ZoneEditorPanel
            cameraId={camera.id}
            connected={camera.streamState === 'CONNECTED' || Boolean(camera.rtspConfigured)}
          />
        </div>
      ) : null}
    </div>
  )
}

function Info({ label, value, icon }: { label: string; value: string; icon?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-sg-muted">{label}</p>
      <p className="mt-1 flex items-center gap-1 text-sm text-sg-text">
        {icon ? <MapPin size={14} className="text-sg-blue" /> : null}
        {value}
      </p>
    </div>
  )
}

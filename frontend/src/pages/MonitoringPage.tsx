import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Video } from 'lucide-react'
import { CameraCard } from '../components/cameras/CameraCard'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { Badge } from '../components/ui/Badge'
import { fetchCameras } from '../services/cameraService'
import type { Camera } from '../types/camera'

export function MonitoringPage() {
  const [cameras, setCameras] = useState<Camera[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      setCameras(await fetchCameras())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar câmeras')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (loading) return <LoadingState label="Carregando grade de monitoramento..." />
  if (error) return <ErrorState message={error} onRetry={() => void load()} />

  const online = cameras.filter((c) => c.status === 'ONLINE').length

  return (
    <div>
      <PageHeader
        title="Monitoramento"
        description="Grade das câmeras da loja. Preview ao vivo quando o stream RTSP estiver conectado."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">
              {online}/{cameras.length} online
            </Badge>
            <Link
              to="/app-setup#webcam"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted hover:text-sg-text"
            >
              <Video size={14} />
              Webcam deste PC
            </Link>
          </div>
        }
      />

      <div className="mb-4 rounded-xl border border-sg-blue/25 bg-sg-blue/5 px-4 py-3 text-sm text-sg-muted">
        Câmeras com stream <strong className="text-sg-text">Conectado</strong> mostram preview ao vivo. Abra a
        câmera para configurar RTSP Intelbras e desenhar zonas.
      </div>

      {cameras.length === 0 ? (
        <div className="rounded-xl border border-dashed border-sg-border p-8 text-center text-sm text-sg-muted">
          Nenhuma câmera cadastrada. Vá em <Link to="/cameras" className="text-sg-blue hover:underline">Câmeras</Link>{' '}
          para adicionar.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cameras.map((camera) => (
            <CameraCard key={camera.id} camera={camera} />
          ))}
        </div>
      )}
    </div>
  )
}

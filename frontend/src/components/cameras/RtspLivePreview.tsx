import { useEffect, useState } from 'react'

const VISION_BASE =
  (typeof window !== 'undefined' &&
    (window as unknown as { smartguardDesktop?: { visionUrl?: string } }).smartguardDesktop?.visionUrl) ||
  'http://127.0.0.1:8090'

interface RtspLivePreviewProps {
  cameraId: number
  cameraName: string
  connected: boolean
  remoteViewerUrl?: string | null
  className?: string
  refreshMs?: number
}

/**
 * Preview local via snapshots do Vision (estável).
 * O iframe WebRTC do MediaMTX fica como fallback opcional só se o snapshot falhar
 * por muito tempo — no desktop o snapshot é o caminho principal.
 */
export function RtspLivePreview({
  cameraId,
  cameraName,
  connected,
  remoteViewerUrl,
  className = '',
  refreshMs = 400,
}: RtspLivePreviewProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [snapshotFails, setSnapshotFails] = useState(0)

  useEffect(() => {
    if (!connected) {
      setSrc(null)
      setError(null)
      setSnapshotFails(0)
      return
    }

    let cancelled = false
    let timer: number | undefined
    let objectUrl: string | null = null

    async function tick() {
      try {
        const res = await fetch(`${VISION_BASE}/streams/${cameraId}/snapshot?t=${Date.now()}`, {
          cache: 'no-store',
        })
        if (!res.ok) {
          throw new Error(
            res.status === 404
              ? 'Aguardando primeiro frame…'
              : `Preview HTTP ${res.status}`,
          )
        }
        const blob = await res.blob()
        if (cancelled) return
        const next = URL.createObjectURL(blob)
        if (objectUrl) URL.revokeObjectURL(objectUrl)
        objectUrl = next
        setSrc(next)
        setError(null)
        setSnapshotFails(0)
      } catch (err) {
        if (!cancelled) {
          setSnapshotFails((n) => n + 1)
          setError(err instanceof Error ? err.message : 'Sem imagem')
        }
      } finally {
        if (!cancelled) {
          timer = window.setTimeout(() => void tick(), refreshMs)
        }
      }
    }

    void tick()

    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [cameraId, connected, refreshMs])

  if (!connected) {
    return (
      <div className={`flex aspect-video items-center justify-center bg-black/50 text-sm text-sg-muted ${className}`}>
        Stream parado — clique em Conectar agora
      </div>
    )
  }

  // Só usa WebRTC se o snapshot falhar várias vezes seguidas
  const useRemotePlayer = Boolean(remoteViewerUrl) && !src && snapshotFails >= 8

  return (
    <div className={`relative aspect-video overflow-hidden bg-black ${className}`}>
      {useRemotePlayer ? (
        <iframe
          src={remoteViewerUrl as string}
          title={`WebRTC — ${cameraName}`}
          className="h-full w-full border-0"
          allow="autoplay; camera; microphone; fullscreen"
        />
      ) : src ? (
        <img src={src} alt={`Ao vivo — ${cameraName}`} className="h-full w-full object-contain" />
      ) : (
        <div className="flex h-full items-center justify-center text-sm text-sg-muted">
          {error ?? 'Carregando imagem…'}
        </div>
      )}
      <div className="pointer-events-none absolute left-3 top-3 rounded bg-sg-red/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
        Ao vivo
      </div>
      {error && src ? (
        <div className="absolute bottom-2 left-2 right-2 rounded bg-black/70 px-2 py-1 text-[10px] text-amber-200">
          {error}
        </div>
      ) : null}
    </div>
  )
}

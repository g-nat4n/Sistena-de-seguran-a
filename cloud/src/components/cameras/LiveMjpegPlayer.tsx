import { memo, useEffect, useMemo, useState } from 'react'
import { getToken } from '../../services/tokenStorage'

function resolveApiBase() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('api')
    if (fromQuery) return fromQuery.replace(/\/$/, '')
  }
  const env = import.meta.env.VITE_API_BASE_URL || '/api'
  if (env.startsWith('http')) return env.replace(/\/$/, '')
  return `${window.location.origin}${env.startsWith('/') ? env : `/${env}`}`.replace(/\/$/, '')
}

function LiveMjpegPlayerInner({
  cameraId,
  cameraName,
  fallbackUrl,
  className,
}: {
  cameraId: number
  cameraName?: string
  fallbackUrl?: string | null
  className?: string
}) {
  const [liveOk, setLiveOk] = useState(true)
  const [tick, setTick] = useState(0)

  const liveSrc = useMemo(() => {
    const token = getToken()
    if (!token || !Number.isFinite(cameraId)) return null
    const base = resolveApiBase()
    // tick só muda em reconnect — não fica reiniciando o stream a cada poll da página
    return `${base}/company/cameras/${cameraId}/live.mjpeg?access_token=${encodeURIComponent(token)}&t=${tick}`
  }, [cameraId, tick])

  useEffect(() => {
    setLiveOk(true)
  }, [cameraId])

  useEffect(() => {
    if (liveOk) return
    const id = window.setInterval(() => setTick((n) => n + 1), 4000)
    return () => window.clearInterval(id)
  }, [liveOk])

  if (liveSrc && liveOk) {
    return (
      <div className="relative">
        <img
          key={liveSrc}
          src={liveSrc}
          alt={cameraName || 'Ao vivo'}
          className={className || 'aspect-video w-full object-cover'}
          decoding="async"
          onError={() => setLiveOk(false)}
          onLoad={() => setLiveOk(true)}
        />
        <span className="absolute left-3 top-3 rounded-md border border-sg-green/40 bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sg-green">
          Ao vivo
        </span>
      </div>
    )
  }

  if (fallbackUrl) {
    return (
      <div className="relative">
        <img
          src={fallbackUrl}
          alt={cameraName || 'Preview'}
          className={className || 'aspect-video w-full object-cover'}
          onError={() => undefined}
        />
        <span className="absolute left-3 top-3 rounded-md border border-sg-amber/40 bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sg-amber">
          Snapshot
        </span>
      </div>
    )
  }

  return (
    <div className={`flex aspect-video items-center justify-center bg-black/40 text-sm text-sg-muted ${className || ''}`}>
      Aguardando stream ao vivo do PC da loja…
    </div>
  )
}

export const LiveMjpegPlayer = memo(LiveMjpegPlayerInner)

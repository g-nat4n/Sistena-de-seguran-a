import { memo, useEffect, useRef, useState } from 'react'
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

/**
 * Player ao vivo: poll do JPEG em memória (~8 FPS).
 * Não usa arquivo/snapshot do banco — só o hub live da nuvem.
 */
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
  const [src, setSrc] = useState<string | null>(null)
  const [liveOk, setLiveOk] = useState(false)
  const blobUrlRef = useRef<string | null>(null)
  const failStreakRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    let timer = 0

    const clearBlob = () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }

    const tick = async () => {
      const token = getToken()
      if (!token || !Number.isFinite(cameraId)) {
        setLiveOk(false)
        timer = window.setTimeout(() => void tick(), 1500)
        return
      }

      const base = resolveApiBase()
      const url = `${base}/company/cameras/${cameraId}/live.jpg?t=${Date.now()}`
      try {
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
        if (cancelled) return
        if (res.status === 200) {
          const blob = await res.blob()
          if (cancelled) return
          const next = URL.createObjectURL(blob)
          clearBlob()
          blobUrlRef.current = next
          setSrc(next)
          setLiveOk(true)
          failStreakRef.current = 0
          timer = window.setTimeout(() => void tick(), 120)
          return
        }
        if (res.status === 204) {
          failStreakRef.current += 1
          if (failStreakRef.current > 8) setLiveOk(false)
          timer = window.setTimeout(() => void tick(), 400)
          return
        }
        failStreakRef.current += 1
        if (failStreakRef.current > 5) setLiveOk(false)
        timer = window.setTimeout(() => void tick(), 800)
      } catch {
        if (cancelled) return
        failStreakRef.current += 1
        if (failStreakRef.current > 5) setLiveOk(false)
        timer = window.setTimeout(() => void tick(), 1000)
      }
    }

    void tick()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      clearBlob()
    }
  }, [cameraId])

  if (src && liveOk) {
    return (
      <div className="relative">
        <img
          src={src}
          alt={cameraName || 'Ao vivo'}
          className={className || 'aspect-video w-full object-cover'}
          decoding="async"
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

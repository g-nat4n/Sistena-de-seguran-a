import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchCameraZones, saveCameraZones } from '../../services/cameraService'
import type { CameraZonesPayload, ZoneDrawMode, ZoneLine, ZonePolygon } from '../../types/zones'

const VISION_BASE =
  (typeof window !== 'undefined' &&
    (window as unknown as { smartguardDesktop?: { visionUrl?: string } }).smartguardDesktop?.visionUrl) ||
  'http://127.0.0.1:8090'

const EMPTY: CameraZonesPayload = { lines: [], polygons: [], shelves: [] }

interface ZoneEditorPanelProps {
  cameraId: number
  connected: boolean
}

function parseZones(json: string): CameraZonesPayload {
  try {
    const data = JSON.parse(json) as Partial<CameraZonesPayload>
    return {
      lines: data.lines ?? [],
      polygons: data.polygons ?? [],
      shelves: data.shelves ?? [],
    }
  } catch {
    return { ...EMPTY }
  }
}

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function rectPoints(a: [number, number], b: [number, number]): [number, number][] {
  const x1 = Math.min(a[0], b[0])
  const x2 = Math.max(a[0], b[0])
  const y1 = Math.min(a[1], b[1])
  const y2 = Math.max(a[1], b[1])
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ]
}

export function ZoneEditorPanel({ cameraId, connected }: ZoneEditorPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const dragStartRef = useRef<[number, number] | null>(null)
  const [zones, setZones] = useState<CameraZonesPayload>(EMPTY)
  const [mode, setMode] = useState<ZoneDrawMode>('rect-area')
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([])
  const [dragCurrent, setDragCurrent] = useState<[number, number] | null>(null)
  const [name, setName] = useState('Área restrita')
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const res = await fetchCameraZones(cameraId)
        if (!cancelled) setZones(parseZones(res.zonesJson))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Falha ao carregar zonas')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [cameraId])

  useEffect(() => {
    if (!connected) {
      setPreviewSrc(null)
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
        if (!res.ok) throw new Error('Sem snapshot')
        const blob = await res.blob()
        if (cancelled) return
        const next = URL.createObjectURL(blob)
        if (objectUrl) URL.revokeObjectURL(objectUrl)
        objectUrl = next
        setPreviewSrc(next)
      } catch {
        /* preview opcional */
      } finally {
        if (!cancelled) timer = window.setTimeout(() => void tick(), 900)
      }
    }
    void tick()
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [cameraId, connected])

  const summary = useMemo(
    () =>
      `${zones.lines.length} limite(s) · ${zones.polygons.length} área(s) · ${zones.shelves.length} prateleira(s)`,
    [zones],
  )

  function redraw() {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (!canvas || !img || !img.naturalWidth) return
    const w = img.clientWidth
    const h = img.clientHeight
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, w, h)

    const drawPoly = (poly: ZonePolygon, stroke: string, fill: string) => {
      if (poly.points.length < 2) return
      ctx.beginPath()
      poly.points.forEach(([x, y], i) => {
        const px = x * w
        const py = y * h
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.font = '12px sans-serif'
      ctx.fillText(poly.name, poly.points[0][0] * w + 6, poly.points[0][1] * h + 16)
    }

    zones.polygons.forEach((p) => drawPoly(p, 'rgb(220, 60, 60)', 'rgba(220, 60, 60, 0.22)'))
    zones.shelves.forEach((p) => drawPoly(p, 'rgb(40, 160, 220)', 'rgba(40, 160, 220, 0.22)'))
    zones.lines.forEach((line: ZoneLine) => {
      ctx.beginPath()
      ctx.moveTo(line.a[0] * w, line.a[1] * h)
      ctx.lineTo(line.b[0] * w, line.b[1] * h)
      ctx.strokeStyle = 'rgb(255, 180, 40)'
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.fillText(line.name, line.a[0] * w + 4, line.a[1] * h - 6)
    })

    // Rascunho de retângulo (arraste)
    const start = dragStartRef.current
    if (start && dragCurrent && (mode === 'rect-area' || mode === 'rect-shelf')) {
      const pts = rectPoints(start, dragCurrent)
      ctx.beginPath()
      pts.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x * w, y * h)
        else ctx.lineTo(x * w, y * h)
      })
      ctx.closePath()
      ctx.fillStyle = mode === 'rect-shelf' ? 'rgba(40,160,220,0.25)' : 'rgba(220,60,60,0.25)'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.setLineDash([6, 4])
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.setLineDash([])
    }

    if (draftPoints.length) {
      ctx.beginPath()
      draftPoints.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x * w, y * h)
        else ctx.lineTo(x * w, y * h)
      })
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.5
      ctx.stroke()
      draftPoints.forEach(([x, y]) => {
        ctx.beginPath()
        ctx.arc(x * w, y * h, 4, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
      })
    }
  }

  useEffect(() => {
    redraw()
  })

  function toNorm(clientX: number, clientY: number): [number, number] | null {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = (clientX - rect.left) / rect.width
    const y = (clientY - rect.top) / rect.height
    return [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]
  }

  function commitRect(a: [number, number], b: [number, number]) {
    const dx = Math.abs(a[0] - b[0])
    const dy = Math.abs(a[1] - b[1])
    if (dx < 0.02 || dy < 0.02) {
      setError('Arraste um pouco mais para formar o quadrado/retângulo.')
      return
    }
    const poly: ZonePolygon = {
      id: uid(mode === 'rect-shelf' ? 'shelf' : 'area'),
      name: name || (mode === 'rect-shelf' ? 'Prateleira' : 'Área restrita'),
      points: rectPoints(a, b),
      alertType: mode === 'rect-shelf' ? 'POSSIBLE_PICKUP' : 'RESTRICTED_AREA_ENTRY',
    }
    setZones((prev) =>
      mode === 'rect-shelf'
        ? { ...prev, shelves: [...prev.shelves, poly] }
        : { ...prev, polygons: [...prev.polygons, poly] },
    )
    setMessage('Zona marcada. Clique em Salvar zonas para aplicar.')
    setError(null)
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (mode !== 'rect-area' && mode !== 'rect-shelf') return
    const point = toNorm(e.clientX, e.clientY)
    if (!point) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStartRef.current = point
    setDragCurrent(point)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dragStartRef.current) return
    const point = toNorm(e.clientX, e.clientY)
    if (!point) return
    setDragCurrent(point)
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dragStartRef.current) return
    const end = toNorm(e.clientX, e.clientY)
    const start = dragStartRef.current
    dragStartRef.current = null
    setDragCurrent(null)
    if (end) commitRect(start, end)
  }

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (mode === 'rect-area' || mode === 'rect-shelf') return
    const point = toNorm(e.clientX, e.clientY)
    if (!point) return
    const next = [...draftPoints, point]
    if (mode === 'line' && next.length === 2) {
      setZones((prev) => ({
        ...prev,
        lines: [
          ...prev.lines,
          {
            id: uid('line'),
            name: name || 'Limite',
            a: next[0],
            b: next[1],
            alertType: 'LINE_CROSSING',
          },
        ],
      }))
      setDraftPoints([])
      setMessage('Limite adicionado. Clique em Salvar zonas.')
      return
    }
    setDraftPoints(next)
  }

  function finishPolygon() {
    if (draftPoints.length < 3) {
      setError('Polígono precisa de pelo menos 3 pontos')
      return
    }
    const poly: ZonePolygon = {
      id: uid('poly'),
      name: name || 'Área',
      points: draftPoints,
      alertType: 'RESTRICTED_AREA_ENTRY',
    }
    setZones((prev) => ({ ...prev, polygons: [...prev.polygons, poly] }))
    setDraftPoints([])
    setMessage('Zona adicionada. Clique em Salvar zonas.')
  }

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      await saveCameraZones(cameraId, zones)
      setMessage('Zonas salvas. O Vision passa a usar em ~20s.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar zonas')
    } finally {
      setSaving(false)
    }
  }

  function removeZone(kind: 'line' | 'polygon' | 'shelf', id: string) {
    setZones((prev) => {
      if (kind === 'line') return { ...prev, lines: prev.lines.filter((z) => z.id !== id) }
      if (kind === 'shelf') return { ...prev, shelves: prev.shelves.filter((z) => z.id !== id) }
      return { ...prev, polygons: prev.polygons.filter((z) => z.id !== id) }
    })
    setMessage('Zona removida (salve para aplicar).')
  }

  const modeHint =
    mode === 'rect-area' || mode === 'rect-shelf'
      ? 'Clique e arraste na imagem para marcar um retângulo/quadrado na área.'
      : mode === 'line'
        ? 'Clique 2 pontos para o limite (passar de X).'
        : 'Clique vários pontos e depois em Fechar forma.'

  return (
    <section className="rounded-xl border border-sg-border bg-sg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold">Zonas e limites da câmera</h3>
          <p className="mt-1 text-xs text-sg-muted">
            Marque na imagem de onde até onde vale a regra. {summary}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['rect-area', 'Área (arrastar)'],
              ['rect-shelf', 'Prateleira'],
              ['line', 'Limite'],
              ['polygon', 'Forma livre'],
            ] as [ZoneDrawMode, string][]
          ).map(([item, label]) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setMode(item)
                setDraftPoints([])
                dragStartRef.current = null
                setDragCurrent(null)
                setName(
                  item === 'line'
                    ? 'Limite'
                    : item === 'rect-shelf'
                      ? 'Prateleira'
                      : 'Área restrita',
                )
              }}
              className={`rounded-lg px-3 py-1.5 text-xs ${
                mode === item ? 'bg-sg-blue text-white' : 'border border-sg-border text-sg-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-xs text-sg-muted">
          Nome da zona
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block rounded-lg border border-sg-border bg-sg-bg px-3 py-1.5 text-sm text-sg-text"
          />
        </label>
        {mode === 'polygon' ? (
          <button
            type="button"
            onClick={finishPolygon}
            className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-text"
          >
            Fechar forma
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setDraftPoints([])
            dragStartRef.current = null
            setDragCurrent(null)
          }}
          className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted"
        >
          Cancelar rascunho
        </button>
        <button
          type="button"
          disabled={saving || loading}
          onClick={() => void handleSave()}
          className="rounded-lg bg-sg-blue px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
        >
          {saving ? 'Salvando…' : 'Salvar zonas'}
        </button>
      </div>

      <p className="mt-2 text-[11px] text-sg-muted">{modeHint}</p>

      <div className="relative mt-3 overflow-hidden rounded-lg border border-sg-border bg-black">
        {previewSrc ? (
          <img
            ref={imgRef}
            src={previewSrc}
            alt="Preview para zonas"
            className="aspect-video w-full object-contain"
            onLoad={redraw}
            draggable={false}
          />
        ) : (
          <div className="flex aspect-video items-center justify-center text-sm text-sg-muted">
            {connected ? 'Aguardando preview do Vision…' : 'Inicie o stream para desenhar sobre a imagem'}
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onClick={handleClick}
        />
      </div>

      <div className="mt-3 space-y-1">
        {[
          ...zones.polygons.map((z) => ({ kind: 'polygon' as const, z })),
          ...zones.shelves.map((z) => ({ kind: 'shelf' as const, z })),
          ...zones.lines.map((z) => ({ kind: 'line' as const, z })),
        ].map(({ kind, z }) => (
          <div
            key={z.id}
            className="flex items-center justify-between rounded-lg border border-sg-border px-3 py-1.5 text-xs"
          >
            <span>
              {kind === 'line' ? 'Limite' : kind === 'shelf' ? 'Prateleira' : 'Área'} · {z.name}
            </span>
            <button
              type="button"
              onClick={() => removeZone(kind, z.id)}
              className="text-sg-red hover:underline"
            >
              Remover
            </button>
          </div>
        ))}
      </div>

      {message ? <p className="mt-2 text-xs text-sg-muted">{message}</p> : null}
      {error ? <p className="mt-2 text-xs text-sg-red">{error}</p> : null}
    </section>
  )
}

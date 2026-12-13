import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertDetailPanel } from '../components/alerts/AlertDetailPanel'
import { Badge } from '../components/ui/Badge'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { usePolling } from '../hooks/usePolling'
import { deleteAlert, fetchAlertById, fetchAlerts } from '../services/alertService'
import { fetchCameras } from '../services/cameraService'
import type { AlertFilters, AlertItem } from '../types/alerts'
import type { Camera } from '../types/camera'
import {
  ALERT_PRIORITY_OPTIONS,
  ALERT_STATUS_OPTIONS,
  ALERT_TYPE_OPTIONS,
  formatDateTime,
  priorityLabel,
  statusLabel,
} from '../utils/labels'

export function AlertsPage() {
  const [filters, setFilters] = useState<AlertFilters>({})
  const [appliedFilters, setAppliedFilters] = useState<AlertFilters>({})
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [cameras, setCameras] = useState<Camera[]>([])
  const [selected, setSelected] = useState<AlertItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(true)
  const [checked, setChecked] = useState(new Set<number>())
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState('')
  const request = useRef(0)
  const ids = alerts.filter(item => checked.has(item.id)).map(item => item.id)
  const all = ids.length > 0 && ids.length === alerts.length
  const location = useLocation()
  const navigate = useNavigate()

  const load = useCallback(async (nextFilters: AlertFilters, silent = false) => {
    const version = ++request.current
    if (!silent) {
      setLoading(true)
      setChecked(new Set())
      setNotice('')
    }
    setError(null)
    try {
      const [alertData, cameraData] = await Promise.all([fetchAlerts(nextFilters), fetchCameras()])
      if (version !== request.current) return
      setAlerts(alertData)
      setCameras(cameraData)
    } catch (err) {
      if (version !== request.current) return
      setError(err instanceof Error ? err.message : 'Falha ao carregar alertas')
    } finally {
      if (version === request.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(appliedFilters)
  }, [appliedFilters, load])

  usePolling(() => load(appliedFilters, true), 8000, live && !selected && !deleting)

  async function openDetails(id: number) {
    try {
      setSelected(await fetchAlertById(id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao abrir alerta')
    }
  }

  useEffect(() => {
    const state = location.state as { openAlertId?: number } | null
    if (state?.openAlertId) {
      void openDetails(state.openAlertId)
      navigate(location.pathname, { replace: true, state: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state])

  async function handleDelete(targets: number[], publicId?: string) {
    const label = publicId ? `o alerta ${publicId}` : `os alertas selecionados (${targets.length})`
    if (!targets.length || !window.confirm(`Excluir ${label}? Esta ação não pode ser desfeita.`)) return
    request.current++
    setDeleting(true)
    const removed = new Set<number>()
    // Limit concurrent requests to the local API and keep failed rows available for retry.
    for (let i = 0; i < targets.length; i += 4) {
      setNotice(`Excluindo alertas… ${i} de ${targets.length}`)
      const batch = targets.slice(i, i + 4)
      const results = await Promise.allSettled(batch.map(id => deleteAlert(id)))
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') removed.add(batch[index])
      })
    }
    setAlerts(prev => prev.filter(item => !removed.has(item.id)))
    setChecked(prev => new Set([...prev].filter(id => !removed.has(id))))
    const failed = targets.length - removed.size
    setNotice(`Alertas excluídos: ${removed.size}.` + (failed ? ` Falhas: ${failed}. Tente novamente.` : ''))
    setDeleting(false)
  }

  function priorityTone(priority: string) {
    if (priority === 'CRITICAL' || priority === 'HIGH') return 'red' as const
    if (priority === 'MEDIUM') return 'amber' as const
    return 'neutral' as const
  }

  return (
    <div>
      <PageHeader
        title="Central de Alertas"
        description="Eventos comportamentais simulados. O sistema não identifica pessoas nem declara crimes automaticamente."
        action={
          <button
            type="button"
            onClick={() => setLive((prev) => !prev)}
            className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-muted hover:text-sg-text"
          >
            {live ? 'Atualização ao vivo: ON (8s)' : 'Atualização ao vivo: OFF'}
          </button>
        }
      />

      <div className="mb-4 grid gap-3 rounded-xl border border-sg-border bg-sg-card/80 p-4 md:grid-cols-3 xl:grid-cols-6">
        <SelectField
          label="Tipo"
          value={filters.type ?? ''}
          options={ALERT_TYPE_OPTIONS}
          onChange={(type) => setFilters((prev) => ({ ...prev, type }))}
        />
        <SelectField
          label="Prioridade"
          value={filters.priority ?? ''}
          options={ALERT_PRIORITY_OPTIONS}
          onChange={(priority) => setFilters((prev) => ({ ...prev, priority }))}
        />
        <SelectField
          label="Status"
          value={filters.status ?? ''}
          options={ALERT_STATUS_OPTIONS}
          onChange={(status) => setFilters((prev) => ({ ...prev, status }))}
        />
        <SelectField
          label="Câmera"
          value={filters.cameraId ?? ''}
          options={cameras.map((c) => ({ value: String(c.id), label: c.name }))}
          onChange={(cameraId) => setFilters((prev) => ({ ...prev, cameraId }))}
        />
        <TextField
          label="De"
          type="datetime-local"
          value={filters.from ? filters.from.slice(0, 16) : ''}
          onChange={(from) =>
            setFilters((prev) => ({ ...prev, from: from ? new Date(from).toISOString() : undefined }))
          }
        />
        <TextField
          label="Até"
          type="datetime-local"
          value={filters.to ? filters.to.slice(0, 16) : ''}
          onChange={(to) =>
            setFilters((prev) => ({ ...prev, to: to ? new Date(to).toISOString() : undefined }))
          }
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={deleting}
          onClick={() => setAppliedFilters(filters)}
          className="rounded-lg bg-sg-blue px-4 py-2 text-sm font-medium text-white hover:bg-sg-blue/90"
        >
          Aplicar filtros
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            setFilters({})
            setAppliedFilters({})
          }}
          className="rounded-lg border border-sg-border px-4 py-2 text-sm text-sg-muted hover:text-sg-text"
        >
          Limpar
        </button>
      </div>

      {notice && <p role="status" className="mb-3 text-sm text-sg-muted">{notice}</p>}
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} onRetry={() => void load(appliedFilters)} /> : null}

      {!loading && !error ? (
        <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90">
          <div className="flex flex-wrap items-center gap-4 border-b border-sg-border px-3 py-2 text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-4 accent-sg-blue"
                ref={node => { if (node) node.indeterminate = ids.length > 0 && !all }}
                checked={all} disabled={deleting || !alerts.length}
                onChange={e => setChecked(new Set(e.target.checked ? alerts.map(item => item.id) : []))}
              />
              Selecionar todos
            </label>
            <span className="text-sg-muted">{ids.length} de {alerts.length} selecionados</span>
            <button type="button" disabled={deleting || !ids.length}
              onClick={() => void handleDelete(ids)}
              className="ml-auto inline-flex items-center gap-2 rounded-lg border border-sg-red/40 px-3 py-2 text-sg-red hover:bg-sg-red/10 disabled:cursor-not-allowed disabled:opacity-50">
              <Trash2 size={15} /> Excluir selecionados
            </button>
          </div>
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-sg-border text-xs uppercase text-sg-muted">
              <tr>
                <th aria-label="Seleção" className="w-10" />
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Câmera</th>
                <th className="px-3 py-2">Prioridade</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Quando</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {alerts.map((alert) => (
                <tr key={alert.id} aria-selected={checked.has(alert.id)} className="aria-selected:bg-sg-blue/10 border-b border-sg-border/70 hover:bg-white/[0.02]">
                  <td className="px-3 py-3">
                    <input type="checkbox" aria-label={`Selecionar ${alert.publicId}`}
                      className="size-4 cursor-pointer accent-sg-blue"
                      disabled={deleting} checked={checked.has(alert.id)}
                      onChange={() => {
                        const next = new Set(checked)
                        if (next.has(alert.id)) next.delete(alert.id)
                        else next.add(alert.id)
                        setChecked(next)
                      }}
                    />
                  </td>
                  <td className="px-3 py-3 font-medium text-sg-blue">{alert.publicId}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-1">
                      <span>{alert.typeLabel}</span>
                      {alert.simulated ? <Badge tone="neutral">Simulado</Badge> : null}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div>
                      <p>{alert.cameraName}</p>
                      <p className="text-xs text-sg-muted">{alert.cameraLocation}</p>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={priorityTone(alert.priority)}>{priorityLabel(alert.priority)}</Badge>
                  </td>
                  <td className="px-3 py-3">{statusLabel(alert.status)}</td>
                  <td className="px-3 py-3 text-sg-muted">{formatDateTime(alert.occurredAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void openDetails(alert.id)}
                        className="rounded-lg border border-sg-border px-3 py-1.5 text-xs hover:border-sg-blue"
                      >
                        Detalhes
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => void handleDelete([alert.id], alert.publicId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sg-red/40 px-3 py-1.5 text-xs text-sg-red hover:bg-sg-red/10"
                      >
                        <Trash2 size={12} /> Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {alerts.length === 0 ? (
            <p className="p-8 text-center text-sm text-sg-muted">Nenhum alerta para os filtros selecionados.</p>
          ) : null}
        </div>
      ) : null}

      {selected ? (
        <AlertDetailPanel
          alert={selected}
          onClose={() => setSelected(null)}
          onUpdated={(updated) => {
            setSelected(updated)
            setAlerts((prev) => prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)))
          }}
          onDeleted={(id) => {
            setAlerts((prev) => prev.filter((item) => item.id !== id))
            setSelected(null)
          }}
        />
      ) : null}
    </div>
  )
}

import { useEffect, useState } from 'react'
import {
  createBehaviorRule,
  deleteBehaviorRule,
  fetchBehaviorRules,
  updateBehaviorRule,
} from '../../services/settingsService'
import { fetchCameras } from '../../services/cameraService'
import type { BehaviorRule } from '../../types/behaviorRules'
import type { Camera } from '../../types/camera'
import { ALERT_PRIORITY_OPTIONS, ALERT_TYPE_OPTIONS, priorityLabel } from '../../utils/labels'
import { Badge } from '../ui/Badge'

const BASE_OPTIONS = ALERT_TYPE_OPTIONS.filter((o) => o.value !== 'CUSTOM_BEHAVIOR')

export function BehaviorRulesPanel() {
  const [rules, setRules] = useState<BehaviorRule[]>([])
  const [cameras, setCameras] = useState<Camera[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    code: '',
    label: '',
    baseType: 'UNUSUAL_DWELL',
    priority: 'MEDIUM',
    enabled: true,
    cameraId: '' as string,
    loiteringSeconds: '25',
    notes: '',
  })

  async function reload() {
    const [nextRules, nextCameras] = await Promise.all([fetchBehaviorRules(), fetchCameras()])
    setRules(nextRules)
    setCameras(nextCameras)
  }

  useEffect(() => {
    void reload().catch((err) => setError(err instanceof Error ? err.message : 'Falha ao carregar regras'))
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const params =
        form.baseType === 'UNUSUAL_DWELL'
          ? JSON.stringify({ loiteringSeconds: Number(form.loiteringSeconds) || 25 })
          : null
      await createBehaviorRule({
        code: form.code || form.label,
        label: form.label,
        baseType: form.baseType,
        priority: form.priority,
        enabled: form.enabled,
        cameraId: form.cameraId ? Number(form.cameraId) : null,
        paramsJson: params,
        notes: form.notes || null,
      })
      setForm((prev) => ({ ...prev, code: '', label: '', notes: '' }))
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao criar regra')
    } finally {
      setSaving(false)
    }
  }

  async function toggleRule(rule: BehaviorRule) {
    try {
      await updateBehaviorRule(rule.id, {
        code: rule.code,
        label: rule.label,
        baseType: rule.baseType,
        priority: rule.priority,
        enabled: !rule.enabled,
        cameraId: rule.cameraId,
        paramsJson: rule.paramsJson,
        notes: rule.notes,
      })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao atualizar regra')
    }
  }

  async function removeRule(id: number) {
    if (!window.confirm('Excluir esta regra personalizada?')) return
    try {
      await deleteBehaviorRule(id)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao excluir regra')
    }
  }

  return (
    <section className="mt-4 rounded-xl border border-sg-border bg-sg-card/90 p-4">
      <h2 className="font-display text-lg font-semibold">Regras e movimentos personalizados</h2>
      <p className="mt-1 text-xs text-sg-muted">
        Crie regras extras no app (ex.: permanência mais sensível só na câmera da entrada). Elas usam um tipo base
        do catálogo e parâmetros opcionais.
      </p>

      <form onSubmit={(e) => void handleCreate(e)} className="mt-3 grid gap-2 md:grid-cols-3">
        <input
          required
          placeholder="Nome (ex.: Parado no estoque)"
          value={form.label}
          onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        />
        <input
          placeholder="Código (opcional)"
          value={form.code}
          onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        />
        <select
          value={form.baseType}
          onChange={(e) => setForm((p) => ({ ...p, baseType: e.target.value }))}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        >
          {BASE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          value={form.priority}
          onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        >
          {ALERT_PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          value={form.cameraId}
          onChange={(e) => setForm((p) => ({ ...p, cameraId: e.target.value }))}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        >
          <option value="">Todas as câmeras</option>
          {cameras.map((cam) => (
            <option key={cam.id} value={cam.id}>
              {cam.name}
            </option>
          ))}
        </select>
        {form.baseType === 'UNUSUAL_DWELL' ? (
          <input
            type="number"
            min={5}
            value={form.loiteringSeconds}
            onChange={(e) => setForm((p) => ({ ...p, loiteringSeconds: e.target.value }))}
            placeholder="Segundos parado"
            className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
          />
        ) : (
          <input
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Observação"
            className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
          />
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-sg-blue px-3 py-2 text-sm font-medium text-white disabled:opacity-60 md:col-span-3"
        >
          {saving ? 'Salvando…' : 'Adicionar regra'}
        </button>
      </form>

      {error ? <p className="mt-2 text-xs text-sg-red">{error}</p> : null}

      <div className="mt-4 space-y-2">
        {rules.length === 0 ? (
          <p className="text-xs text-sg-muted">Nenhuma regra personalizada ainda.</p>
        ) : (
          rules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sg-border p-3 text-sm"
            >
              <div>
                <p className="font-medium">{rule.label}</p>
                <p className="text-xs text-sg-muted">
                  {rule.code} · base {rule.baseTypeLabel} · {rule.cameraName || 'Todas câmeras'} ·{' '}
                  {priorityLabel(rule.priority)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={rule.enabled ? 'green' : 'neutral'}>
                  {rule.enabled ? 'Ativa' : 'Inativa'}
                </Badge>
                <button
                  type="button"
                  onClick={() => void toggleRule(rule)}
                  className="rounded-lg border border-sg-border px-2 py-1 text-xs text-sg-muted"
                >
                  {rule.enabled ? 'Desativar' : 'Ativar'}
                </button>
                <button
                  type="button"
                  onClick={() => void removeRule(rule.id)}
                  className="rounded-lg border border-sg-red/40 px-2 py-1 text-xs text-sg-red"
                >
                  Excluir
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}

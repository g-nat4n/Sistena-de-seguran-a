import { useEffect, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingState } from '../components/ui/LoadingState'
import { PageHeader } from '../components/ui/PageHeader'
import { useAuth } from '../contexts/AuthContext'
import { fetchUsers } from '../services/authService'
import {
  fetchRegistrationOpen,
  fetchStoreSettings,
  setRegistrationOpen,
  updateDetectionConfig,
  type StoreSettings,
} from '../services/settingsService'
import type { AuthUser } from '../types/auth'
import { BehaviorRulesPanel } from '../components/settings/BehaviorRulesPanel'
import { NotificationSettingsPanel } from '../components/settings/NotificationSettingsPanel'
import { TrainingUploadPanel } from '../components/settings/TrainingUploadPanel'
import { ALERT_PRIORITY_OPTIONS, priorityLabel } from '../utils/labels'

export function SettingsPage() {
  const { hasRole } = useAuth()
  const canManage = hasRole('ADMIN', 'MANAGER')
  const isAdmin = hasRole('ADMIN')
  const [settings, setSettings] = useState<StoreSettings | null>(null)
  const [users, setUsers] = useState<AuthUser[]>([])
  const [registrationOpen, setRegistrationOpenState] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingReg, setSavingReg] = useState(false)
  const [savedRows, setSavedRows] = useState<StoreSettings['detectionConfigs']>([])
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    async function load() {
      if (!canManage) {
        setLoading(false)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const [store, userList] = await Promise.all([fetchStoreSettings(), fetchUsers()])
        setSettings(store)
        setSavedRows(store.detectionConfigs)
        setUsers(userList)
        if (isAdmin) {
          setRegistrationOpenState(await fetchRegistrationOpen())
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha ao carregar configurações')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [canManage, isAdmin])

  if (!canManage) {
    return (
      <div>
        <PageHeader
          title="Configurações"
          description="Gerencie loja, usuários e áreas de monitoramento."
        />
        <ErrorState message="Acesso restrito a Administrador e Gerente." />
      </div>
    )
  }

  if (loading) return <LoadingState />
  if (error || !settings) return <ErrorState message={error ?? 'Configurações indisponíveis'} />

  const rows = settings.detectionConfigs
  const active = rows.filter(row => row.enabled).length
  const changes = rows.filter(row => {
    const saved = savedRows.find(item => item.id === row.id)
    return saved?.enabled !== row.enabled || saved.defaultPriority !== row.defaultPriority ||
      saved.monitoringArea !== row.monitoringArea
  })

  async function saveRows(targets: typeof rows) {
    setSaving(true)
    setFeedback('')
    const updated = new Map<number, (typeof rows)[number]>()
    const failed: string[] = []
    for (const cfg of targets) {
      const { defaultPriority, enabled, monitoringArea, notes, paramsJson } = cfg
      try {
        updated.set(cfg.id, await updateDetectionConfig(cfg.id, {
          defaultPriority, enabled, monitoringArea, notes, paramsJson,
        }))
      } catch {
        failed.push(cfg.alertTypeLabel)
      }
    }
    const merge = (row: (typeof rows)[number]) => updated.get(row.id) ?? row
    setSavedRows(prev => prev.map(merge))
    setSettings(prev => prev && { ...prev, detectionConfigs: prev.detectionConfigs.map(merge) })
    setFeedback(failed.length ? `Falha ao salvar ${failed.join(', ')}. Tente novamente.` : 'Alterações salvas.')
    setSaving(false)
  }

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Dados da loja, perfis e prioridades de detecção simulada."
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
          <h2 className="font-display text-lg font-semibold">Loja</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="text-xs text-sg-muted">Nome</dt><dd>{settings.name}</dd></div>
            <div><dt className="text-xs text-sg-muted">Endereço</dt><dd>{settings.address || '—'}</dd></div>
            <div><dt className="text-xs text-sg-muted">Telefone</dt><dd>{settings.phone || '—'}</dd></div>
            <div>
              <dt className="text-xs text-sg-muted">Horário comercial</dt>
              <dd>{settings.businessHoursStart} — {settings.businessHoursEnd}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
          <h2 className="font-display text-lg font-semibold">Usuários e permissões</h2>
          {isAdmin && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sg-border bg-sg-bg/40 p-3">
              <div>
                <p className="text-sm font-medium text-sg-text">Liberar novos cadastros</p>
                <p className="text-xs text-sg-muted">
                  Quando ativo, outras pessoas podem se cadastrar na tela de login (como operador).
                </p>
              </div>
              <button
                type="button"
                disabled={savingReg}
                onClick={async () => {
                  setSavingReg(true)
                  try {
                    setRegistrationOpenState(await setRegistrationOpen(!registrationOpen))
                  } finally {
                    setSavingReg(false)
                  }
                }}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  registrationOpen ? 'bg-sg-green/20 text-sg-green' : 'bg-sg-border/40 text-sg-muted'
                }`}
              >
                {registrationOpen ? 'Cadastro aberto' : 'Cadastro fechado'}
              </button>
            </div>
          )}
          <div className="mt-3 space-y-2">
            {users.map((user) => (
              <div key={user.id} className="rounded-lg border border-sg-border p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{user.name}</p>
                  {user.roles.map((role) => (
                    <Badge key={role} tone="blue">{role}</Badge>
                  ))}
                </div>
                <p className="text-xs text-sg-muted">{user.email}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {isAdmin ? <NotificationSettingsPanel /> : null}

      <section className="mt-4 rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <h2 className="font-display text-lg font-semibold">Catálogo de comportamentos</h2>
        <p className="mt-1 text-xs text-sg-muted">
          Ative/desative tipos e ajuste prioridade. O Vision respeita isso em ~20s. Sem biometria e sem declaração
          automática de crime.
        </p>
        <fieldset disabled={saving} className="mt-3 min-w-0 overflow-x-auto" onChange={() => setFeedback('')}>
          <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-sg-muted">{active} de {rows.length} ativos</span>
            <button type="button" disabled={!active} className="text-sg-blue disabled:opacity-50"
              onClick={() => {
                setFeedback('')
                setSettings({ ...settings, detectionConfigs: rows.map(row => ({ ...row, enabled: false })) })
              }}>
              Desativar todos
            </button>
            <span role="status">{feedback || (changes.length ? `Alterações pendentes (${changes.length})` : '')}</span>
          </div>
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-sg-border text-xs uppercase text-sg-muted">
              <tr>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Prioridade</th>
                <th className="px-3 py-2">Área</th>
                <th className="px-3 py-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input type="checkbox" aria-label="Selecionar todos os comportamentos"
                      ref={el => { if (el) el.indeterminate = active > 0 && active < rows.length }}
                      checked={active > 0 && active === rows.length} disabled={!rows.length}
                      onChange={event => {
                        const enabled = event.target.checked
                        setSettings({ ...settings, detectionConfigs: rows.map(row => ({ ...row, enabled })) })
                      }}
                    />
                    Ativo
                  </label>
                </th>
                <th className="px-3 py-2">
                  <button type="button" disabled={!changes.length}
                    className="whitespace-nowrap rounded-lg bg-sg-blue px-3 py-2 text-xs text-white disabled:opacity-50"
                    onClick={() => {
                      if (window.confirm(`Salvar alterações em ${changes.length} comportamentos? Total ativo após salvar: ${active} de ${rows.length}.`)) {
                        void saveRows(changes)
                      }
                    }}>
                    {saving ? 'Salvando…' : 'Salvar todos'}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {settings.detectionConfigs.map((cfg) => (
                <tr key={cfg.id} className="border-b border-sg-border/70">
                  <td className="px-3 py-3">{cfg.alertTypeLabel}</td>
                  <td className="px-3 py-3">
                    <select
                      value={cfg.defaultPriority}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev
                            ? {
                                ...prev,
                                detectionConfigs: prev.detectionConfigs.map((item) =>
                                  item.id === cfg.id
                                    ? { ...item, defaultPriority: e.target.value }
                                    : item,
                                ),
                              }
                            : prev,
                        )
                      }
                      className="rounded border border-sg-border bg-sg-bg px-2 py-1 text-xs"
                    >
                      {ALERT_PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <input
                      value={cfg.monitoringArea ?? ''}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev
                            ? {
                                ...prev,
                                detectionConfigs: prev.detectionConfigs.map((item) =>
                                  item.id === cfg.id
                                    ? { ...item, monitoringArea: e.target.value }
                                    : item,
                                ),
                              }
                            : prev,
                        )
                      }
                      className="w-40 rounded border border-sg-border bg-sg-bg px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={cfg.alertTypeLabel}
                      checked={cfg.enabled}
                      onChange={(e) =>
                        setSettings((prev) =>
                          prev
                            ? {
                                ...prev,
                                detectionConfigs: prev.detectionConfigs.map((item) =>
                                  item.id === cfg.id ? { ...item, enabled: e.target.checked } : item,
                                ),
                              }
                            : prev,
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      disabled={!changes.includes(cfg)}
                      onClick={() => void saveRows([cfg])}
                      className="rounded-lg border border-sg-border px-2 py-1 text-xs text-sg-muted hover:text-sg-text disabled:opacity-60"
                    >
                      Salvar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>
        <p className="mt-2 text-[11px] text-sg-muted">
          Prioridade padrão da tabela: {priorityLabel('MEDIUM')} — ajuste por tipo conforme a loja.
        </p>
      </section>

      <BehaviorRulesPanel />
      <TrainingUploadPanel />
    </div>
  )
}

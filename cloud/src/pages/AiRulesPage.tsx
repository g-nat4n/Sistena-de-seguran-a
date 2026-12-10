import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../contexts/AuthContext'
import { createBehaviorRule, fetchBehaviorRules, fetchCompanyStores, updateBehaviorRule } from '../services/companyService'
import type { BehaviorRuleItem, CompanyStoreItem } from '../types/company'

export function AiRulesPage() {
  const { isOperator } = useAuth()
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [storeId, setStoreId] = useState('')
  const [rules, setRules] = useState<BehaviorRuleItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState({
    label: '',
    baseType: 'SUSPICIOUS_MOVEMENT',
    priority: 'HIGH',
    enabled: 'true',
  })

  const storeOptions = useMemo(
    () => stores.map((s) => ({ value: String(s.id), label: s.name })),
    [stores],
  )

  useEffect(() => {
    void fetchCompanyStores()
      .then((st) => {
        setStores(st)
        if (st[0]) setStoreId(String(st[0].id))
      })
      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [])

  useEffect(() => {
    if (!storeId) return
    void fetchBehaviorRules(Number(storeId))
      .then(setRules)
      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [storeId])

  return (
    <div className="space-y-6">
      <PageHeader title="Configuração da IA" description="Regras de comportamento por loja (habilitar/desabilitar detecções)." />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <SelectField label="Loja" value={storeId} onChange={setStoreId} options={storeOptions} allowEmpty={false} />

      {isOperator && storeId ? (
        <form
          className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            void createBehaviorRule({
              storeId: Number(storeId),
              label: form.label,
              baseType: form.baseType,
              priority: form.priority,
              enabled: form.enabled === 'true',
            })
              .then(async () => {
                setMessage('Regra criada')
                setForm((f) => ({ ...f, label: '' }))
                setRules(await fetchBehaviorRules(Number(storeId)))
              })
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
          }}
        >
          <TextField label="Nome da regra" value={form.label} onChange={(v) => setForm((f) => ({ ...f, label: v }))} required />
          <SelectField
            label="Tipo base"
            value={form.baseType}
            onChange={(v) => setForm((f) => ({ ...f, baseType: v }))}
            options={['SUSPICIOUS_MOVEMENT', 'UNUSUAL_DWELL', 'RESTRICTED_AREA', 'ABANDONED_OBJECT', 'LOITERING'].map((t) => ({
              value: t,
              label: t,
            }))}
            allowEmpty={false}
          />
          <SelectField
            label="Prioridade"
            value={form.priority}
            onChange={(v) => setForm((f) => ({ ...f, priority: v }))}
            options={['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((t) => ({ value: t, label: t }))}
            allowEmpty={false}
          />
          <SelectField
            label="Ativa"
            value={form.enabled}
            onChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
            options={[
              { value: 'true', label: 'Sim' },
              { value: 'false', label: 'Não' },
            ]}
            allowEmpty={false}
          />
          <button type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white sm:col-span-2">
            Criar regra
          </button>
        </form>
      ) : null}

      <div className="space-y-2">
        {rules.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sg-border bg-sg-card/90 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-sg-text">{r.label}</p>
              <p className="text-xs text-sg-muted">
                {r.baseType} · {r.priority} · {r.enabled ? 'ATIVA' : 'OFF'}
              </p>
            </div>
            {isOperator ? (
              <button
                type="button"
                className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-text"
                onClick={() => {
                  void updateBehaviorRule(r.id, {
                    storeId: r.storeId,
                    label: r.label,
                    baseType: r.baseType,
                    priority: r.priority,
                    enabled: !r.enabled,
                    cameraId: r.cameraId,
                    paramsJson: r.paramsJson ?? undefined,
                    notes: r.notes ?? undefined,
                  })
                    .then(async () => setRules(await fetchBehaviorRules(Number(storeId))))
                    .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
                }}
              >
                {r.enabled ? 'Desativar' : 'Ativar'}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

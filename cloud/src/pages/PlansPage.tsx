import { useEffect, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { TextField } from '../components/ui/TextField'
import { createPlan, fetchPlans } from '../services/companyService'
import type { PlanItem } from '../types/company'

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function PlansPage() {
  const [plans, setPlans] = useState<PlanItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    code: '',
    name: '',
    maxCameras: '4',
    monthlyPrice: '99',
    notes: '',
  })

  const load = async () => {
    setPlans(await fetchPlans())
  }

  useEffect(() => {
    void load().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha ao carregar'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title="Planos" description="Pacotes de assinatura com limite de câmeras e preço mensal." />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <form
        className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          setBusy(true)
          setMessage(null)
          void createPlan({
            code: form.code,
            name: form.name,
            maxCameras: Number(form.maxCameras) || 1,
            monthlyPriceCents: Math.round((Number(form.monthlyPrice) || 0) * 100),
            active: true,
            notes: form.notes || undefined,
          })
            .then(async () => {
              setMessage('Plano criado')
              setForm({ code: '', name: '', maxCameras: '4', monthlyPrice: '99', notes: '' })
              await load()
            })
            .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
            .finally(() => setBusy(false))
        }}
      >
        <TextField label="Código" value={form.code} onChange={(v) => setForm((f) => ({ ...f, code: v }))} required placeholder="COMERCIO_4" />
        <TextField label="Nome" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <TextField label="Máx. câmeras" type="number" value={form.maxCameras} onChange={(v) => setForm((f) => ({ ...f, maxCameras: v }))} required />
        <TextField label="Preço mensal (R$)" type="number" value={form.monthlyPrice} onChange={(v) => setForm((f) => ({ ...f, monthlyPrice: v }))} required />
        <div className="sm:col-span-2">
          <TextField label="Notas" value={form.notes} onChange={(v) => setForm((f) => ({ ...f, notes: v }))} />
        </div>
        <button disabled={busy} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
          Criar plano
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-sg-muted">
            <tr>
              <th className="pb-2 pr-3">Nome</th>
              <th className="pb-2 pr-3">Código</th>
              <th className="pb-2 pr-3">Câmeras</th>
              <th className="pb-2">Preço</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{p.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{p.code}</td>
                <td className="py-2 pr-3 text-sg-muted">{p.maxCameras}</td>
                <td className="py-2 text-sg-muted">{formatPrice(p.monthlyPriceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

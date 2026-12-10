import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { createCustomer, fetchCustomers, fetchPlans } from '../services/companyService'
import type { CustomerItem, PlanItem } from '../types/company'

export function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [plans, setPlans] = useState<PlanItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    name: '',
    document: '',
    email: '',
    phone: '',
    planId: '',
    notes: '',
  })

  const planOptions = useMemo(
    () => plans.filter((p) => p.active).map((p) => ({ value: String(p.id), label: `${p.name} (${p.maxCameras} cams)` })),
    [plans],
  )

  const load = async () => {
    const [cu, pl] = await Promise.all([fetchCustomers(), fetchPlans()])
    setCustomers(cu)
    setPlans(pl)
  }

  useEffect(() => {
    void load().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha ao carregar'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title="Clientes" description="Contas da operadora vinculadas a planos e lojas." />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <form
        className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          setBusy(true)
          setMessage(null)
          void createCustomer({
            name: form.name,
            document: form.document || undefined,
            email: form.email || undefined,
            phone: form.phone || undefined,
            planId: form.planId ? Number(form.planId) : null,
            active: true,
            notes: form.notes || undefined,
          })
            .then(async () => {
              setMessage('Cliente criado')
              setForm({ name: '', document: '', email: '', phone: '', planId: '', notes: '' })
              await load()
            })
            .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
            .finally(() => setBusy(false))
        }}
      >
        <TextField label="Nome" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <SelectField
          label="Plano"
          value={form.planId}
          onChange={(v) => setForm((f) => ({ ...f, planId: v }))}
          options={planOptions}
          allowEmpty
          emptyLabel="Sem plano"
        />
        <TextField label="Documento" value={form.document} onChange={(v) => setForm((f) => ({ ...f, document: v }))} />
        <TextField label="Telefone" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} />
        <TextField label="E-mail" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} />
        <TextField label="Notas" value={form.notes} onChange={(v) => setForm((f) => ({ ...f, notes: v }))} />
        <button disabled={busy} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
          Criar cliente
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-sg-muted">
            <tr>
              <th className="pb-2 pr-3">Nome</th>
              <th className="pb-2 pr-3">Plano</th>
              <th className="pb-2 pr-3">Lojas</th>
              <th className="pb-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{c.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{c.planName ?? '—'}</td>
                <td className="py-2 pr-3 text-sg-muted">{c.storeCount}</td>
                <td className="py-2 text-sg-muted">{c.active ? 'Ativo' : 'Inativo'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { createCompanyStore, fetchCompanyStores, fetchCustomers, fetchPlans } from '../services/companyService'
import type { CompanyStoreItem, CustomerItem, PlanItem } from '../types/company'

export function StoresPage() {
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [plans, setPlans] = useState<PlanItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    customerId: '',
    name: '',
    address: '',
    phone: '',
    planId: '',
    maxCameras: '',
  })

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers],
  )
  const planOptions = useMemo(
    () => plans.filter((p) => p.active).map((p) => ({ value: String(p.id), label: p.name })),
    [plans],
  )

  const load = async () => {
    const [st, cu, pl] = await Promise.all([fetchCompanyStores(), fetchCustomers(), fetchPlans()])
    setStores(st)
    setCustomers(cu)
    setPlans(pl)
  }

  useEffect(() => {
    void load().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha ao carregar'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title="Lojas" description="Unidades vinculadas a um cliente e, opcionalmente, a um plano." />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <form
        className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!form.customerId) return
          setBusy(true)
          setMessage(null)
          void createCompanyStore({
            customerId: Number(form.customerId),
            name: form.name,
            address: form.address || undefined,
            phone: form.phone || undefined,
            planId: form.planId ? Number(form.planId) : null,
            maxCameras: form.maxCameras ? Number(form.maxCameras) : null,
          })
            .then(async () => {
              setMessage('Loja criada')
              setForm({ customerId: '', name: '', address: '', phone: '', planId: '', maxCameras: '' })
              await load()
            })
            .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
            .finally(() => setBusy(false))
        }}
      >
        <SelectField
          label="Cliente"
          value={form.customerId}
          onChange={(v) => setForm((f) => ({ ...f, customerId: v }))}
          options={customerOptions}
          allowEmpty
          emptyLabel="Selecione"
        />
        <TextField label="Nome da loja" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <TextField label="Endereço" value={form.address} onChange={(v) => setForm((f) => ({ ...f, address: v }))} />
        <TextField label="Telefone" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} />
        <SelectField
          label="Plano (opcional)"
          value={form.planId}
          onChange={(v) => setForm((f) => ({ ...f, planId: v }))}
          options={planOptions}
          allowEmpty
          emptyLabel="Herdar do cliente"
        />
        <TextField
          label="Máx. câmeras"
          type="number"
          value={form.maxCameras}
          onChange={(v) => setForm((f) => ({ ...f, maxCameras: v }))}
          hint="Vazio = plano"
        />
        <button
          disabled={busy || !form.customerId}
          type="submit"
          className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2"
        >
          Criar loja
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-sg-muted">
            <tr>
              <th className="pb-2 pr-3">Loja</th>
              <th className="pb-2 pr-3">Cliente</th>
              <th className="pb-2 pr-3">Plano</th>
              <th className="pb-2">Câmeras</th>
            </tr>
          </thead>
          <tbody>
            {stores.map((s) => (
              <tr key={s.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{s.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{s.customerName ?? '—'}</td>
                <td className="py-2 pr-3 text-sg-muted">{s.planName ?? '—'}</td>
                <td className="py-2 text-sg-muted">
                  {s.cameraCount}/{s.maxCameras ?? '∞'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

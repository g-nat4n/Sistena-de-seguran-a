import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { createGateway, fetchCompanyStores, fetchCustomers, fetchGateways } from '../services/companyService'
import type { CompanyStoreItem, CustomerItem, GatewayItem } from '../types/company'

function statusTone(status: string) {
  if (status === 'ONLINE') return 'text-sg-green'
  if (status === 'PENDING') return 'text-sg-amber'
  return 'text-sg-muted'
}

export function GatewaysPage() {
  const [gateways, setGateways] = useState<GatewayItem[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    customerId: '',
    storeId: '',
    name: '',
    notes: '',
  })

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers],
  )
  const storeOptions = useMemo(() => {
    const cid = form.customerId
    return stores
      .filter((s) => !cid || String(s.customerId ?? '') === cid)
      .map((s) => ({ value: String(s.id), label: s.name }))
  }, [stores, form.customerId])

  const load = async () => {
    const [gw, cu, st] = await Promise.all([fetchGateways(), fetchCustomers(), fetchCompanyStores()])
    setGateways(gw)
    setCustomers(cu)
    setStores(st)
  }

  useEffect(() => {
    void load().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha ao carregar'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gateways"
        description="Equipamentos de borda. A chave (deviceKey) é gerada no cadastro para pareamento futuro."
      />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <form
        className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!form.customerId) return
          setBusy(true)
          setMessage(null)
          void createGateway({
            customerId: Number(form.customerId),
            storeId: form.storeId ? Number(form.storeId) : null,
            name: form.name,
            notes: form.notes || undefined,
          })
            .then(async (created) => {
              setMessage(`Gateway registrado · chave ${created.deviceKey}`)
              setForm({ customerId: '', storeId: '', name: '', notes: '' })
              await load()
            })
            .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
            .finally(() => setBusy(false))
        }}
      >
        <SelectField
          label="Cliente"
          value={form.customerId}
          onChange={(v) => setForm((f) => ({ ...f, customerId: v, storeId: '' }))}
          options={customerOptions}
          allowEmpty
          emptyLabel="Selecione"
        />
        <SelectField
          label="Loja (opcional)"
          value={form.storeId}
          onChange={(v) => setForm((f) => ({ ...f, storeId: v }))}
          options={storeOptions}
          allowEmpty
          emptyLabel="Sem loja"
        />
        <TextField label="Nome do gateway" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <TextField label="Notas" value={form.notes} onChange={(v) => setForm((f) => ({ ...f, notes: v }))} />
        <button
          disabled={busy || !form.customerId}
          type="submit"
          className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2"
        >
          Registrar gateway
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-sg-muted">
            <tr>
              <th className="pb-2 pr-3">Nome</th>
              <th className="pb-2 pr-3">Cliente</th>
              <th className="pb-2 pr-3">Status</th>
              <th className="pb-2">Device key</th>
            </tr>
          </thead>
          <tbody>
            {gateways.map((g) => (
              <tr key={g.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{g.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{g.customerName}</td>
                <td className={`py-2 pr-3 ${statusTone(g.status)}`}>{g.status}</td>
                <td className="py-2 font-mono text-[11px] text-sg-muted" title={g.deviceKey}>
                  {g.deviceKey}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { AddCamerasWizard } from '../components/cameras/AddCamerasWizard'
import { CustomerHome } from '../components/customer/CustomerHome'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../contexts/AuthContext'
import { createCompanyCamera, fetchCompanyCameras, fetchCompanyStores } from '../services/companyService'
import type { CompanyCameraItem, CompanyStoreItem } from '../types/company'

export function CamerasPage() {
  const { isOperator, isCustomer } = useAuth()
  if (isCustomer && !isOperator) return <CustomerHome />
  return <OperatorCamerasPage />
}

function OperatorCamerasPage() {
  const { isOperator } = useAuth()
  const [wizardOpen, setWizardOpen] = useState(false)
  const [cameras, setCameras] = useState<CompanyCameraItem[]>([])
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    storeId: '',
    name: '',
    identifier: '',
    location: '',
    type: 'BULLET',
    status: 'OFFLINE',
  })

  const storeOptions = useMemo(
    () => stores.map((s) => ({ value: String(s.id), label: `${s.name}${s.customerName ? ` · ${s.customerName}` : ''}` })),
    [stores],
  )

  const load = async () => {
    const [cams, st] = await Promise.all([fetchCompanyCameras(), fetchCompanyStores()])
    setCameras(cams)
    setStores(st)
  }

  useEffect(() => {
    void load().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Câmeras"
        description="Cadastro e status online/offline por loja. A IA lê o subfluxo; o gravador do cliente continua gravando tudo."
        action={
          isOperator && !wizardOpen ? (
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-sg-green px-3 py-2 text-sm font-semibold text-[#06210f]"
            >
              <Plus size={16} /> Adicionar câmeras
            </button>
          ) : null
        }
      />
      {isOperator && wizardOpen ? (
        <AddCamerasWizard onClose={() => setWizardOpen(false)} onSaved={() => void load().catch(() => undefined)} />
      ) : null}
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      {isOperator ? (
        <details className="rounded-xl border border-sg-border bg-sg-card/60 p-3">
          <summary className="cursor-pointer text-sm font-semibold text-sg-muted">Cadastro manual (sem RTSP)</summary>
        <form
          className="mt-3 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!form.storeId) return
            setBusy(true)
            void createCompanyCamera({
              storeId: Number(form.storeId),
              name: form.name,
              identifier: form.identifier,
              location: form.location,
              type: form.type,
              status: form.status,
            })
              .then(async () => {
                setMessage('Câmera criada')
                setForm({ storeId: '', name: '', identifier: '', location: '', type: 'BULLET', status: 'OFFLINE' })
                await load()
              })
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
              .finally(() => setBusy(false))
          }}
        >
          <SelectField label="Loja" value={form.storeId} onChange={(v) => setForm((f) => ({ ...f, storeId: v }))} options={storeOptions} emptyLabel="Selecione" />
          <TextField label="Nome" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
          <TextField label="Identificador" value={form.identifier} onChange={(v) => setForm((f) => ({ ...f, identifier: v }))} required placeholder="CAM-01" />
          <TextField label="Local" value={form.location} onChange={(v) => setForm((f) => ({ ...f, location: v }))} required />
          <SelectField
            label="Tipo"
            value={form.type}
            onChange={(v) => setForm((f) => ({ ...f, type: v }))}
            options={['BULLET', 'DOME', 'PTZ', 'FISHEYE', 'SIMULATED'].map((t) => ({ value: t, label: t }))}
            allowEmpty={false}
          />
          <SelectField
            label="Status"
            value={form.status}
            onChange={(v) => setForm((f) => ({ ...f, status: v }))}
            options={['ONLINE', 'OFFLINE', 'MAINTENANCE'].map((t) => ({ value: t, label: t }))}
            allowEmpty={false}
          />
          <button disabled={busy || !form.storeId} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
            Criar câmera
          </button>
        </form>
        </details>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-sg-muted">
            <tr>
              <th className="pb-2 pr-3">Nome</th>
              <th className="pb-2 pr-3">Loja</th>
              <th className="pb-2 pr-3">Status</th>
              <th className="pb-2">Stream</th>
            </tr>
          </thead>
          <tbody>
            {cameras.map((c) => (
              <tr key={c.id} className="border-t border-sg-border/60">
                <td className="py-2 pr-3 text-sg-text">{c.name}</td>
                <td className="py-2 pr-3 text-sg-muted">{c.storeName ?? '—'}</td>
                <td className={`py-2 pr-3 ${c.online ? 'text-sg-green' : 'text-sg-amber'}`}>{c.status}</td>
                <td className="py-2 text-sg-muted">{c.streamState}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

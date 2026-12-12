import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import {
  createGateway,
  fetchCompanyStores,
  fetchCustomers,
  fetchGateways,
  testGatewayHealth,
  updateGatewayConnection,
} from '../services/companyService'
import type { CompanyStoreItem, CustomerItem, GatewayItem } from '../types/company'

function statusTone(status: string) {
  if (status === 'ONLINE') return 'text-sg-green'
  if (status === 'PENDING') return 'text-sg-amber'
  return 'text-sg-muted'
}

const emptyForm = {
  customerId: '',
  storeId: '',
  name: '',
  gatewayType: 'MIKROTIK',
  apiBaseUrl: '',
  viewerBaseUrl: '',
  publicHost: '',
  deviceKey: '',
  notes: '',
}

export function GatewaysPage() {
  const [gateways, setGateways] = useState<GatewayItem[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [edit, setEdit] = useState({
    gatewayType: 'MIKROTIK',
    apiBaseUrl: '',
    viewerBaseUrl: '',
    publicHost: '',
    notes: '',
  })
  const [form, setForm] = useState(emptyForm)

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

  const startEdit = (g: GatewayItem) => {
    setEditingId(g.id)
    setEdit({
      gatewayType: g.gatewayType || 'GENERIC',
      apiBaseUrl: g.apiBaseUrl || '',
      viewerBaseUrl: g.viewerBaseUrl || '',
      publicHost: g.publicHost || '',
      notes: g.notes || '',
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gateways / sites"
        description="Cadastre o site MikroTik com as URLs do PC SmartGuard na VPN. Teste a conexão e abra o acesso remoto."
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
            gatewayType: form.gatewayType,
            apiBaseUrl: form.apiBaseUrl || undefined,
            viewerBaseUrl: form.viewerBaseUrl || undefined,
            publicHost: form.publicHost || undefined,
            deviceKey: form.deviceKey || undefined,
            notes: form.notes || undefined,
          })
            .then(async (created) => {
              setMessage(`Site registrado · deviceKey ${created.deviceKey}`)
              try {
                await navigator.clipboard.writeText(created.deviceKey)
                setMessage(`Site registrado · deviceKey copiada: ${created.deviceKey}`)
              } catch {
                /* ignore clipboard */
              }
              setForm(emptyForm)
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
        <TextField label="Nome do site / gateway" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <SelectField
          label="Tipo"
          value={form.gatewayType}
          onChange={(v) => setForm((f) => ({ ...f, gatewayType: v }))}
          allowEmpty={false}
          options={[
            { value: 'MIKROTIK', label: 'MikroTik (VPN)' },
            { value: 'GENERIC', label: 'Genérico' },
          ]}
        />
        <TextField
          label="API do PC (apiBaseUrl)"
          value={form.apiBaseUrl}
          onChange={(v) => setForm((f) => ({ ...f, apiBaseUrl: v }))}
          placeholder="http://10.10.0.2:8080/api"
        />
        <TextField
          label="Viewer MediaMTX (viewerBaseUrl)"
          value={form.viewerBaseUrl}
          onChange={(v) => setForm((f) => ({ ...f, viewerBaseUrl: v }))}
          placeholder="http://10.10.0.2:8889"
        />
        <TextField
          label="Host público / WireGuard (referência)"
          value={form.publicHost}
          onChange={(v) => setForm((f) => ({ ...f, publicHost: v }))}
          placeholder="endpoint WG ou IP"
        />
        <TextField
          label="deviceKey do PC da loja (opcional)"
          value={form.deviceKey}
          onChange={(v) => setForm((f) => ({ ...f, deviceKey: v }))}
          placeholder="Cole a chave gerada em Este PC → Gateway"
        />
        <TextField label="Notas" value={form.notes} onChange={(v) => setForm((f) => ({ ...f, notes: v }))} />
        <button
          disabled={busy || !form.customerId}
          type="submit"
          className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2"
        >
          Registrar site
        </button>
      </form>

      <div className="space-y-3">
        {gateways.map((g) => (
          <div key={g.id} className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-base font-semibold text-sg-text">{g.name}</p>
                <p className="mt-1 text-xs text-sg-muted">
                  {g.customerName}
                  {g.storeName ? ` · ${g.storeName}` : ''} · {g.gatewayType || 'GENERIC'}
                </p>
                <p className={`mt-1 text-sm ${statusTone(g.status)}`}>{g.status}</p>
                <p className="mt-1 font-mono text-[11px] text-sg-muted" title={g.deviceKey}>
                  deviceKey {g.deviceKey}
                  <button
                    type="button"
                    className="ml-2 text-sg-blue underline"
                    onClick={() => {
                      void navigator.clipboard.writeText(g.deviceKey).then(() => setMessage('deviceKey copiada'))
                    }}
                  >
                    copiar
                  </button>
                </p>
                {g.apiBaseUrl ? <p className="mt-1 break-all text-[11px] text-sg-muted">API {g.apiBaseUrl}</p> : null}
                {g.viewerBaseUrl ? (
                  <p className="mt-0.5 break-all text-[11px] text-sg-muted">Viewer {g.viewerBaseUrl}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-text hover:border-sg-blue/50"
                  onClick={() => startEdit(g)}
                >
                  Configurar
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-sg-border px-3 py-1.5 text-xs text-sg-text hover:border-sg-blue/50"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true)
                    setMessage(null)
                    void testGatewayHealth(g.id)
                      .then(async (h) => {
                        setMessage(
                          h.online
                            ? `ONLINE · ${h.latencyMs ?? '?'} ms · ${h.message}`
                            : `OFFLINE · ${h.message}`,
                        )
                        await load()
                      })
                      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha no health'))
                      .finally(() => setBusy(false))
                  }}
                >
                  Testar conexão
                </button>
                <Link
                  to={`/sites/${g.id}`}
                  className="rounded-lg bg-sg-blue px-3 py-1.5 text-xs text-white"
                >
                  Abrir site
                </Link>
              </div>
            </div>

            {editingId === g.id ? (
              <form
                className="mt-4 grid gap-3 border-t border-sg-border/60 pt-4 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  setBusy(true)
                  setMessage(null)
                  void updateGatewayConnection(g.id, {
                    gatewayType: edit.gatewayType,
                    apiBaseUrl: edit.apiBaseUrl,
                    viewerBaseUrl: edit.viewerBaseUrl,
                    publicHost: edit.publicHost,
                    notes: edit.notes,
                  })
                    .then(async () => {
                      setMessage('Conexão do site salva')
                      setEditingId(null)
                      await load()
                    })
                    .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha ao salvar'))
                    .finally(() => setBusy(false))
                }}
              >
                <SelectField
                  label="Tipo"
                  value={edit.gatewayType}
                  onChange={(v) => setEdit((f) => ({ ...f, gatewayType: v }))}
                  allowEmpty={false}
                  options={[
                    { value: 'MIKROTIK', label: 'MikroTik (VPN)' },
                    { value: 'GENERIC', label: 'Genérico' },
                  ]}
                />
                <TextField
                  label="Host público / WG"
                  value={edit.publicHost}
                  onChange={(v) => setEdit((f) => ({ ...f, publicHost: v }))}
                />
                <TextField
                  label="apiBaseUrl"
                  value={edit.apiBaseUrl}
                  onChange={(v) => setEdit((f) => ({ ...f, apiBaseUrl: v }))}
                  placeholder="http://10.10.0.2:8080/api"
                />
                <TextField
                  label="viewerBaseUrl"
                  value={edit.viewerBaseUrl}
                  onChange={(v) => setEdit((f) => ({ ...f, viewerBaseUrl: v }))}
                  placeholder="http://10.10.0.2:8889"
                />
                <TextField
                  label="Notas"
                  value={edit.notes}
                  onChange={(v) => setEdit((f) => ({ ...f, notes: v }))}
                />
                <div className="flex items-end gap-2">
                  <button type="submit" disabled={busy} className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50">
                    Salvar conexão
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-sg-border px-3 py-2 text-sm text-sg-muted"
                    onClick={() => setEditingId(null)}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

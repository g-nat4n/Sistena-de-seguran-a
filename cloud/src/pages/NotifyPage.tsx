import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { fetchCustomerNotify, fetchCustomers, updateCustomerNotify } from '../services/companyService'
import type { CustomerItem, CustomerNotify } from '../types/company'

export function NotifyPage() {
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [customerId, setCustomerId] = useState('')
  const [notify, setNotify] = useState<CustomerNotify | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState({
    telegramEnabled: false,
    telegramChatIds: '',
    whatsappEnabled: false,
    whatsappPhone: '',
  })

  const options = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers],
  )

  useEffect(() => {
    void fetchCustomers()
      .then((list) => {
        setCustomers(list)
        if (list[0]) setCustomerId(String(list[0].id))
      })
      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [])

  useEffect(() => {
    if (!customerId) return
    void fetchCustomerNotify(Number(customerId))
      .then((n) => {
        setNotify(n)
        setForm({
          telegramEnabled: n.telegramEnabled,
          telegramChatIds: n.telegramChatIds ?? '',
          whatsappEnabled: n.whatsappEnabled,
          whatsappPhone: n.whatsappPhone ?? '',
        })
      })
      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [customerId])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Telegram e WhatsApp"
        description="Destinos por cliente. O bot Telegram e o token WhatsApp (Meta) são globais em app_settings; aqui ficam Chat IDs e telefone do cliente."
      />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <SelectField label="Cliente" value={customerId} onChange={setCustomerId} options={options} allowEmpty={false} />

      {notify ? (
        <form
          className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            void updateCustomerNotify(Number(customerId), {
              telegramEnabled: form.telegramEnabled,
              telegramChatIds: form.telegramChatIds,
              whatsappEnabled: form.whatsappEnabled,
              whatsappPhone: form.whatsappPhone,
            })
              .then((n) => {
                setNotify(n)
                setMessage('Notificações do cliente salvas')
              })
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
          }}
        >
          <label className="flex items-center gap-2 text-sm text-sg-text">
            <input
              type="checkbox"
              checked={form.telegramEnabled}
              onChange={(e) => setForm((f) => ({ ...f, telegramEnabled: e.target.checked }))}
            />
            Telegram ativo
          </label>
          <TextField
            label="Chat IDs Telegram (CSV)"
            value={form.telegramChatIds}
            onChange={(v) => setForm((f) => ({ ...f, telegramChatIds: v }))}
            hint="Ex.: 123456789,987654321"
          />
          <label className="flex items-center gap-2 text-sm text-sg-text">
            <input
              type="checkbox"
              checked={form.whatsappEnabled}
              onChange={(e) => setForm((f) => ({ ...f, whatsappEnabled: e.target.checked }))}
            />
            WhatsApp ativo
          </label>
          <TextField
            label="Telefone WhatsApp (E.164)"
            value={form.whatsappPhone}
            onChange={(v) => setForm((f) => ({ ...f, whatsappPhone: v }))}
            hint="Ex.: 5511999999999 — requer notify_whatsapp_token + phone-number-id"
          />
          <button type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white sm:col-span-2">
            Salvar
          </button>
        </form>
      ) : null}
    </div>
  )
}

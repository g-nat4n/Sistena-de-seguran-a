import { useEffect, useMemo, useState } from 'react'
import { Clock, Send } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { fetchCustomerNotify, fetchCustomers, updateCustomerNotify } from '../services/companyService'
import type { CustomerItem, CustomerNotify } from '../types/company'

/**
 * Issue P9: o WhatsApp (Meta Cloud API) tem custo por mensagem e o preço oficial da mensagem de
 * utilidade ainda não foi confirmado. Até a equipe liberar (VITE_WHATSAPP_LIBERADO=true no build
 * do painel e a trava equivalente no backend), o painel nunca liga o envio: guarda só o telefone,
 * e o cliente fica na fila como "pedido pendente". O Telegram segue como canal padrão.
 */
const WHATSAPP_LIBERADO = import.meta.env.VITE_WHATSAPP_LIBERADO === 'true'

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
        description="Destinos por cliente. O Telegram é o canal padrão. O bot Telegram e o token WhatsApp (Meta) são globais em app_settings; aqui ficam Chat IDs e telefone do cliente."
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
              // Sem liberação, nunca liga o envio: o telefone fica guardado como pedido pendente.
              whatsappEnabled: WHATSAPP_LIBERADO ? form.whatsappEnabled : false,
              whatsappPhone: form.whatsappPhone,
            })
              .then((n) => {
                setNotify(n)
                setForm((f) => ({ ...f, whatsappEnabled: n.whatsappEnabled }))
                setMessage(
                  !WHATSAPP_LIBERADO && form.whatsappPhone.trim()
                    ? 'Salvo. O WhatsApp deste cliente ficou na fila de pedidos pendentes (sem envio).'
                    : 'Notificações do cliente salvas',
                )
              })
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
          }}
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-sg-text sm:col-span-2">
            <Send size={15} className="text-sg-blue" /> Telegram · canal padrão, sem custo por mensagem
          </p>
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
          <WhatsAppStatus enabledOnServer={notify.whatsappEnabled} phone={notify.whatsappPhone ?? ''} />
          {WHATSAPP_LIBERADO ? (
            <label className="flex items-center gap-2 text-sm text-sg-text">
              <input
                type="checkbox"
                checked={form.whatsappEnabled}
                onChange={(e) => setForm((f) => ({ ...f, whatsappEnabled: e.target.checked }))}
              />
              WhatsApp ativo (cada mensagem tem custo)
            </label>
          ) : (
            <p className="text-xs text-sg-muted">
              Informe o telefone para registrar o pedido. O envio só começa quando a equipe liberar o canal.
            </p>
          )}
          <TextField
            label="Telefone WhatsApp (E.164)"
            value={form.whatsappPhone}
            onChange={(v) => setForm((f) => ({ ...f, whatsappPhone: v }))}
            hint="Ex.: 5511999999999. Enviar também exige notify_whatsapp_token + phone-number-id."
          />
          <button type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white sm:col-span-2">
            Salvar
          </button>
        </form>
      ) : null}
    </div>
  )
}

function WhatsAppStatus({ enabledOnServer, phone }: { enabledOnServer: boolean; phone: string }) {
  if (enabledOnServer && !WHATSAPP_LIBERADO) {
    return (
      <p className="rounded-lg border border-sg-red/50 bg-sg-red/10 p-3 text-sm text-sg-text sm:col-span-2">
        <strong className="text-sg-red">WhatsApp ligado no servidor sem liberação.</strong> Cada alerta deste cliente pode gerar custo.
        Salvar este formulário desliga o envio e mantém o telefone na fila.
      </p>
    )
  }
  return (
    <div className="flex items-start gap-2 rounded-lg border border-dashed border-sg-amber/60 bg-sg-amber/10 p-3 text-sm text-sg-text sm:col-span-2">
      <Clock size={16} className="mt-0.5 shrink-0 text-sg-amber" />
      <div>
        <p className="font-semibold">
          WhatsApp ·{' '}
          {WHATSAPP_LIBERADO
            ? enabledOnServer
              ? 'enviando'
              : 'desligado'
            : phone
              ? 'pedido pendente, aguardando liberação'
              : 'aguardando liberação'}
        </p>
        <p className="text-xs text-sg-muted">
          A Meta cobra por mensagem de utilidade e o preço oficial ainda não foi confirmado. Ligado sem controle, vira custo
          variável por câmera. O contador de mensagens por cliente por mês ainda depende do backend.
        </p>
      </div>
    </div>
  )
}

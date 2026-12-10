import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { useAuth } from '../contexts/AuthContext'
import {
  createSubscription,
  fetchCustomers,
  fetchInvoices,
  fetchPlans,
  fetchSubscriptions,
  generateInvoice,
  markInvoicePaid,
  updateSubscriptionStatus,
} from '../services/companyService'
import type { CustomerItem, InvoiceItem, PlanItem, SubscriptionItem } from '../types/company'

function money(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function BillingPage() {
  const { isOperator } = useAuth()
  const [subs, setSubs] = useState<SubscriptionItem[]>([])
  const [invoices, setInvoices] = useState<InvoiceItem[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [plans, setPlans] = useState<PlanItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState({ customerId: '', planId: '', status: 'TRIAL' })

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers],
  )
  const planOptions = useMemo(
    () => plans.map((p) => ({ value: String(p.id), label: `${p.name} (${money(p.monthlyPriceCents)})` })),
    [plans],
  )

  const load = async () => {
    const [s, i] = await Promise.all([fetchSubscriptions(), fetchInvoices()])
    setSubs(s)
    setInvoices(i)
    if (isOperator) {
      const [c, p] = await Promise.all([fetchCustomers(), fetchPlans()])
      setCustomers(c)
      setPlans(p)
    }
  }

  useEffect(() => {
    void load().catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [isOperator])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensalidades"
        description="Assinaturas (TRIAL/ACTIVE/PAST_DUE/CANCELLED), faturas e baixa manual. Webhook em /api/billing/webhook."
      />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      {isOperator ? (
        <form
          className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!form.customerId || !form.planId) return
            void createSubscription({
              customerId: Number(form.customerId),
              planId: Number(form.planId),
              status: form.status,
            })
              .then(async () => {
                setMessage('Assinatura criada')
                await load()
              })
              .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
          }}
        >
          <SelectField label="Cliente" value={form.customerId} onChange={(v) => setForm((f) => ({ ...f, customerId: v }))} options={customerOptions} emptyLabel="Selecione" />
          <SelectField label="Plano" value={form.planId} onChange={(v) => setForm((f) => ({ ...f, planId: v }))} options={planOptions} emptyLabel="Selecione" />
          <SelectField
            label="Status"
            value={form.status}
            onChange={(v) => setForm((f) => ({ ...f, status: v }))}
            options={['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED'].map((s) => ({ value: s, label: s }))}
            allowEmpty={false}
          />
          <button type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white sm:col-span-3">
            Criar assinatura
          </button>
        </form>
      ) : null}

      <section className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <h2 className="mb-3 font-display text-lg font-semibold">Assinaturas</h2>
        <div className="space-y-2">
          {subs.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-sg-border/60 py-2 text-sm">
              <div>
                <p className="text-sg-text">
                  {s.customerName} · {s.planName}
                </p>
                <p className="text-xs text-sg-muted">
                  {s.status} · {money(s.monthlyPriceCents)}
                  {s.nextDueAt ? ` · vence ${new Date(s.nextDueAt).toLocaleDateString('pt-BR')}` : ''}
                </p>
              </div>
              {isOperator ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="rounded border border-sg-border px-2 py-1 text-xs" onClick={() => void updateSubscriptionStatus(s.id, 'ACTIVE').then(load)}>
                    Ativar
                  </button>
                  <button type="button" className="rounded border border-sg-border px-2 py-1 text-xs" onClick={() => void updateSubscriptionStatus(s.id, 'PAST_DUE').then(load)}>
                    Inadimplente
                  </button>
                  <button
                    type="button"
                    className="rounded bg-sg-blue px-2 py-1 text-xs text-white"
                    onClick={() =>
                      void generateInvoice(s.id)
                        .then(async () => {
                          setMessage('Fatura gerada')
                          await load()
                        })
                        .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
                    }
                  >
                    Gerar fatura
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
        <h2 className="mb-3 font-display text-lg font-semibold">Faturas</h2>
        <div className="space-y-2">
          {invoices.map((inv) => (
            <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-sg-border/60 py-2 text-sm">
              <div>
                <p className="text-sg-text">
                  {inv.customerName} · {money(inv.amountCents)}
                </p>
                <p className="text-xs text-sg-muted">
                  {inv.status} · ref {inv.externalRef ?? '—'} · venc. {new Date(inv.dueAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
              {isOperator && inv.status === 'OPEN' ? (
                <button
                  type="button"
                  className="rounded bg-sg-green/20 px-2 py-1 text-xs text-sg-green"
                  onClick={() =>
                    void markInvoicePaid(inv.id)
                      .then(async () => {
                        setMessage('Fatura marcada como paga')
                        await load()
                      })
                      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
                  }
                >
                  Marcar paga
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

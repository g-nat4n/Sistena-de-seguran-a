import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { SelectField } from '../components/ui/SelectField'
import { TextField } from '../components/ui/TextField'
import { createCustomerUser, fetchCustomers } from '../services/companyService'
import type { CustomerItem } from '../types/company'

export function CustomerAccessPage() {
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [form, setForm] = useState({
    customerId: '',
    name: '',
    email: '',
    password: '',
  })

  const options = useMemo(
    () => customers.map((c) => ({ value: String(c.id), label: c.name })),
    [customers],
  )

  useEffect(() => {
    void fetchCustomers()
      .then(setCustomers)
      .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Acessos do cliente"
        description="Cria usuário CUSTOMER_USER vinculado a um cliente — portal isolado no mesmo cloud."
      />
      {message ? <p className="rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-muted">{message}</p> : null}

      <form
        className="grid gap-3 rounded-xl border border-sg-border bg-sg-card/90 p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!form.customerId) return
          void createCustomerUser({
            customerId: Number(form.customerId),
            name: form.name,
            email: form.email,
            password: form.password,
          })
            .then((user) => {
              setMessage(`Acesso criado: ${user.email}`)
              setForm({ customerId: form.customerId, name: '', email: '', password: '' })
            })
            .catch((ex) => setMessage(ex instanceof Error ? ex.message : 'Falha'))
        }}
      >
        <SelectField
          label="Cliente"
          value={form.customerId}
          onChange={(v) => setForm((f) => ({ ...f, customerId: v }))}
          options={options}
          emptyLabel="Selecione"
        />
        <TextField label="Nome" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} required />
        <TextField label="E-mail" type="email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} required />
        <TextField label="Senha" type="password" value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} required />
        <button disabled={!form.customerId} type="submit" className="rounded-lg bg-sg-blue px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2">
          Criar acesso
        </button>
      </form>
    </div>
  )
}

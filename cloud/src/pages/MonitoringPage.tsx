import { useEffect, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { fetchMonitoring } from '../services/companyService'
import type { MonitoringItem } from '../types/company'

function tone(status: string) {
  if (status === 'ONLINE' || status === 'CONNECTED') return 'border-sg-green/40 text-sg-green'
  if (status === 'PENDING' || status === 'MAINTENANCE') return 'border-sg-amber/40 text-sg-amber'
  return 'border-sg-border text-sg-muted'
}

export function MonitoringPage() {
  const [items, setItems] = useState<MonitoringItem[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchMonitoring()
      .then(setItems)
      .catch((ex) => setError(ex instanceof Error ? ex.message : 'Falha'))
    const id = window.setInterval(() => {
      void fetchMonitoring().then(setItems).catch(() => undefined)
    }, 15000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title="Monitoramento" description="Grade de saúde: câmeras e gateways online/offline." />
      {error ? <p className="text-sm text-sg-red">{error}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <article key={`${item.kind}-${item.id}`} className={`rounded-xl border bg-sg-card/90 p-4 ${tone(item.status)}`}>
            <p className="text-[11px] uppercase tracking-wide opacity-80">{item.kind}</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-sg-text">{item.name}</h2>
            <p className="mt-1 text-xs text-sg-muted">
              {item.customerName ?? '—'} · {item.storeName ?? 'sem loja'}
            </p>
            <p className="mt-3 text-sm font-medium">{item.status}</p>
            {item.previewUrl ? (
              <img src={item.previewUrl} alt="" className="mt-3 h-28 w-full rounded-lg object-cover opacity-90" />
            ) : null}
          </article>
        ))}
      </div>
    </div>
  )
}

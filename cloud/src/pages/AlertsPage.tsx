import { useEffect, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { fetchCompanyAlerts } from '../services/companyService'
import type { CompanyAlertItem } from '../types/company'

export function AlertsPage() {
  const [alerts, setAlerts] = useState<CompanyAlertItem[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchCompanyAlerts(undefined, 100)
      .then(setAlerts)
      .catch((ex) => setError(ex instanceof Error ? ex.message : 'Falha'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader title="Alertas e histórico" description="Ocorrências com evidência (foto/clipe) agregadas na nuvem. Cada evento é para revisão humana: a IA não identifica nem acusa ninguém." />
      {error ? <p className="text-sm text-sg-red">{error}</p> : null}
      <div className="space-y-3">
        {alerts.map((a) => (
          <article key={a.id} className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-base font-semibold text-sg-text">{a.typeLabel}</p>
                <p className="mt-1 text-xs text-sg-muted">
                  {a.publicId} · {a.cameraName} · {a.storeName ?? '—'} · {new Date(a.occurredAt).toLocaleString('pt-BR')}
                </p>
                <p className="mt-2 text-sm text-sg-muted">{a.description}</p>
              </div>
              <div className="text-right text-xs">
                <p className="text-sg-amber">{a.priority}</p>
                <p className="text-sg-muted">{a.status}</p>
              </div>
            </div>
            {a.evidenceUrl ? (
              <img src={a.evidenceUrl} alt="" className="mt-3 max-h-48 rounded-lg border border-sg-border object-contain" />
            ) : null}
          </article>
        ))}
        {!alerts.length && !error ? <p className="text-sm text-sg-muted">Nenhum alerta ainda.</p> : null}
      </div>
    </div>
  )
}

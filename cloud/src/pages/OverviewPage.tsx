import { useEffect, useState } from 'react'
import { Camera, Radio, RefreshCw, Store, Users } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { fetchCompanyOverview } from '../services/companyService'
import type { CompanyOverview } from '../types/company'

export function OverviewPage() {
  const [overview, setOverview] = useState<CompanyOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setOverview(await fetchCompanyOverview())
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Falha ao carregar overview')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Visão consolidada de clientes, lojas, câmeras e gateways na nuvem."
        action={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border border-sg-border bg-sg-card px-3 py-2 text-sm text-sg-text"
          >
            <RefreshCw size={14} /> Atualizar
          </button>
        }
      />

      {error ? (
        <p className="mb-4 rounded-lg border border-sg-red/40 bg-sg-red/10 px-3 py-2 text-sm text-red-200">{error}</p>
      ) : null}

      {loading && !overview ? (
        <p className="text-sm text-sg-muted">Carregando...</p>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Clientes"
            value={overview?.customers ?? 0}
            subtitle={`${overview?.activeCustomers ?? 0} ativos`}
            icon={Users}
            accent="blue"
          />
          <StatCard title="Lojas" value={overview?.stores ?? 0} icon={Store} accent="green" />
          <StatCard title="Câmeras" value={overview?.cameras ?? 0} icon={Camera} accent="amber" />
          <StatCard
            title="Gateways"
            value={overview?.gateways ?? 0}
            subtitle={`${overview?.gatewaysOnline ?? 0} online · ${overview?.gatewaysPending ?? 0} pendentes`}
            icon={Radio}
            accent="blue"
          />
        </section>
      )}
    </div>
  )
}

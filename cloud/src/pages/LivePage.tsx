import { useEffect, useState } from 'react'
import { PageHeader } from '../components/ui/PageHeader'
import { fetchGateways, fetchGatewayLive } from '../services/companyService'
import type { GatewayItem } from '../types/company'

export function LivePage() {
  const [gateways, setGateways] = useState<GatewayItem[]>([])
  const [selected, setSelected] = useState<GatewayItem | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void fetchGateways()
      .then(setGateways)
      .catch((ex) => setError(ex instanceof Error ? ex.message : 'Falha'))
  }, [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ao vivo (edge)"
        description="Preview remoto via snapshot/HLS publicado pelo gateway (heartbeat). Sem RTSP 24/7 na nuvem."
      />
      {error ? <p className="text-sm text-sg-red">{error}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {gateways.map((g) => (
          <button
            key={g.id}
            type="button"
            className="rounded-xl border border-sg-border bg-sg-card/90 p-4 text-left hover:border-sg-blue/50"
            onClick={() => {
              void fetchGatewayLive(g.id)
                .then(setSelected)
                .catch((ex) => setError(ex instanceof Error ? ex.message : 'Falha'))
            }}
          >
            <p className="font-display text-base font-semibold text-sg-text">{g.name}</p>
            <p className="mt-1 text-xs text-sg-muted">
              {g.customerName} · {g.status}
            </p>
            <p className="mt-2 font-mono text-[11px] text-sg-muted">key {g.deviceKey.slice(0, 8)}…</p>
          </button>
        ))}
      </div>

      {selected ? (
        <section className="rounded-xl border border-sg-border bg-sg-card/90 p-4">
          <h2 className="font-display text-lg font-semibold text-sg-text">{selected.name}</h2>
          <p className="mt-1 text-xs text-sg-muted">
            Status {selected.status}
            {selected.lastSeenAt ? ` · visto ${new Date(selected.lastSeenAt).toLocaleString('pt-BR')}` : ''}
          </p>
          {selected.snapshotUrl ? (
            <img src={selected.snapshotUrl} alt="Snapshot" className="mt-4 max-h-96 w-full rounded-lg object-contain" />
          ) : (
            <p className="mt-4 text-sm text-sg-muted">Sem snapshot ainda. O edge deve POST /api/gateway/heartbeat com snapshotUrl.</p>
          )}
          {selected.hlsUrl ? (
            <p className="mt-3 break-all text-xs text-sg-blue">
              HLS: <a href={selected.hlsUrl}>{selected.hlsUrl}</a>
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}

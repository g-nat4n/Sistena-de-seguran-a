import { useState, type FormEvent } from 'react'
import { Shield } from 'lucide-react'
import {
  DEFAULT_MOBILE_SERVER_URL,
  getSavedMobileServerUrl,
  normalizeServerUrl,
  saveMobileServerUrl,
} from '../services/mobileServer'

export function MobileConnectPage() {
  const [serverUrl, setServerUrl] = useState(getSavedMobileServerUrl())
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleConnect(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const normalized = normalizeServerUrl(serverUrl)
    if (!/^https?:\/\/.+/i.test(normalized)) {
      setError('Informe um endereço válido, ex.: http://100.73.67.50:4173')
      return
    }

    setBusy(true)
    saveMobileServerUrl(normalized)

    try {
      const health = await fetch(`${normalized}/api/health`, { method: 'GET' })
      if (!health.ok) {
        throw new Error('Servidor respondeu com erro')
      }
      window.location.assign(normalized)
    } catch {
      setBusy(false)
      setError(
        'Não foi possível conectar. Confira se o Tailscale está ativo e se o PC servidor está ligado com o SmartGuard aberto.',
      )
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-sg-bg px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sg-blue/15 text-sg-blue">
            <Shield className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-sg-text">SmartGuard AI</h1>
          <p className="mt-2 text-sm text-sg-muted">
            Conecte no servidor da loja (mesma conta Tailscale do PC).
          </p>
        </div>

        <form onSubmit={handleConnect} className="space-y-4 rounded-2xl border border-sg-border bg-sg-card/70 p-5">
          <label className="block text-sm text-sg-text">
            Endereço do servidor
            <input
              className="mt-1 w-full rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm text-sg-text outline-none focus:border-sg-blue"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder={DEFAULT_MOBILE_SERVER_URL}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>

          <p className="text-xs text-sg-muted">
            Exemplo Tailscale: <span className="text-sg-text">{DEFAULT_MOBILE_SERVER_URL}</span>
          </p>

          {error && <p className="text-sm text-sg-red">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-sg-blue px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Conectando…' : 'Conectar ao servidor'}
          </button>
        </form>
      </div>
    </div>
  )
}

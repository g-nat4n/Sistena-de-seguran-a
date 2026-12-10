import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Cloud } from 'lucide-react'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../contexts/AuthContext'

export function LoginPage() {
  const { user, login, loading, hasCloudAccess } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('empresa@smartguard.local')
  const [password, setPassword] = useState('admin123')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user && hasCloudAccess) {
    return <Navigate to="/" replace />
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(email.trim().toLowerCase(), password)
      const redirectTo = (location.state as { from?: string } | null)?.from ?? '/'
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-sg-border bg-sg-card/90 p-6 shadow-2xl backdrop-blur">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sg-blue/15 text-sg-blue">
            <Cloud size={20} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">SmartGuard Cloud</h1>
            <p className="text-sm text-sg-muted">Painel da operadora</p>
          </div>
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          <TextField
            label="E-mail"
            type="email"
            value={email}
            onChange={setEmail}
            required
            autoComplete="username"
          />
          <TextField
            label="Senha"
            type="password"
            value={password}
            onChange={setPassword}
            required
            autoComplete="current-password"
          />
          {error ? <p className="text-sm text-sg-red">{error}</p> : null}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-sg-blue px-3 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {submitting ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <p className="mt-4 text-[11px] leading-relaxed text-sg-muted">
          Demo operadora: <span className="text-sg-text">empresa@smartguard.local</span> /{' '}
          <span className="text-sg-text">admin123</span>. Clientes usam o acesso criado em Acessos.
        </p>
      </div>
    </div>
  )
}

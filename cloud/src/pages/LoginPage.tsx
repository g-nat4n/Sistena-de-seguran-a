import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../contexts/AuthContext'

const PARTICLES = [
  { top: '14%', left: '18%', delay: '0s', size: 4 },
  { top: '22%', left: '78%', delay: '0.8s', size: 3 },
  { top: '38%', left: '12%', delay: '1.4s', size: 5 },
  { top: '48%', left: '88%', delay: '0.3s', size: 3 },
  { top: '68%', left: '20%', delay: '1.1s', size: 4 },
  { top: '74%', left: '72%', delay: '1.8s', size: 3 },
  { top: '58%', left: '48%', delay: '0.5s', size: 2 },
  { top: '28%', left: '52%', delay: '1.6s', size: 3 },
]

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
    <div className="login-stage relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="login-orb login-orb-a" aria-hidden />
      <div className="login-orb login-orb-b" aria-hidden />
      <div className="login-orb login-orb-c" aria-hidden />
      <div className="login-grid" aria-hidden />
      <div className="login-scan" aria-hidden />

      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="login-particle"
          aria-hidden
          style={{
            top: p.top,
            left: p.left,
            width: p.size,
            height: p.size,
            animationDelay: p.delay,
          }}
        />
      ))}

      <div className="login-panel relative z-10 w-full max-w-md">
        <div className="login-brand mb-8 flex flex-col items-center text-center">
          <div className="login-logo-wrap mb-5">
            <img
              src="/smartguard-logo.svg"
              alt="SmartGuard"
              className="login-logo h-20 w-20"
              width={80}
              height={80}
            />
            <span className="login-logo-ring" aria-hidden />
            <span className="login-logo-ring login-logo-ring-delay" aria-hidden />
          </div>

          <p className="login-title font-display text-4xl font-extrabold tracking-tight text-sg-text md:text-5xl">
            SmartGuard
          </p>
          <p className="login-cloud-tag mt-1 font-display text-lg font-semibold tracking-[0.18em] text-sg-blue uppercase">
            Cloud
          </p>
          <p className="login-subtitle mt-3 max-w-sm text-sm text-sg-muted">
            Painel da operadora — clientes, câmeras e monitoramento em um só lugar.
          </p>
          <div className="login-status mt-4 inline-flex items-center gap-2 rounded-full border border-sg-border/70 bg-sg-card/50 px-3 py-1 text-[11px] text-sg-muted">
            <span className="login-status-dot" />
            Sistema online
          </div>
        </div>

        <form
          className="login-card space-y-4 rounded-2xl border border-sg-border/80 bg-sg-card/75 p-6 backdrop-blur-xl"
          onSubmit={handleSubmit}
        >
          <div className="login-field login-field-1">
            <TextField
              label="E-mail"
              type="email"
              value={email}
              onChange={setEmail}
              required
              autoComplete="username"
            />
          </div>
          <div className="login-field login-field-2">
            <TextField
              label="Senha"
              type="password"
              value={password}
              onChange={setPassword}
              required
              revealable
              autoComplete="current-password"
            />
          </div>
          {error ? <p className="login-field login-field-3 text-sm text-sg-red">{error}</p> : null}
          <div className="login-field login-field-3">
            <button
              type="submit"
              disabled={submitting}
              className={`login-cta w-full rounded-xl px-3 py-3 text-sm font-semibold text-white transition disabled:opacity-50 ${
                submitting ? 'login-cta-busy' : ''
              }`}
            >
              {submitting ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <span className="login-spinner" aria-hidden />
                  Entrando...
                </span>
              ) : (
                'Entrar'
              )}
            </button>
          </div>
        </form>

        <p className="login-hint mt-5 text-center text-[11px] leading-relaxed text-sg-muted">
          Demo: <span className="text-sg-text">empresa@smartguard.local</span> /{' '}
          <span className="text-sg-text">admin123</span>
        </p>
      </div>
    </div>
  )
}

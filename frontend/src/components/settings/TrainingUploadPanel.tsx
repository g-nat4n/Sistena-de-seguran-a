import { useEffect, useState } from 'react'
import { fetchCameras } from '../../services/cameraService'
import {
  deleteTrainingSample,
  fetchTrainingSamples,
  uploadTrainingSample,
  type TrainingSample,
} from '../../services/settingsService'
import type { Camera } from '../../types/camera'
import { ALERT_TYPE_OPTIONS, formatDateTime } from '../../utils/labels'

export function TrainingUploadPanel() {
  const [samples, setSamples] = useState<TrainingSample[]>([])
  const [cameras, setCameras] = useState<Camera[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [alertType, setAlertType] = useState('POSSIBLE_CONCEALMENT')
  const [verdict, setVerdict] = useState<'POSITIVE' | 'NEGATIVE'>('POSITIVE')
  const [label, setLabel] = useState('')
  const [cameraId, setCameraId] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function reload() {
    const [nextSamples, nextCameras] = await Promise.all([fetchTrainingSamples(), fetchCameras()])
    setSamples(nextSamples)
    setCameras(nextCameras)
  }

  useEffect(() => {
    void reload().catch((err) => setError(err instanceof Error ? err.message : 'Falha ao carregar treino'))
  }, [])

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!file) {
      setError('Selecione um vídeo (mp4/webm/mov)')
      return
    }
    if (file.size > 200 * 1024 * 1024) {
      setError('Arquivo acima de 200 MB. Envie um clipe mais curto.')
      return
    }
    setSaving(true)
    setError(null)
    setMessage(null)
    try {
      await uploadTrainingSample({
        file,
        alertType,
        verdict,
        label: label || undefined,
        cameraId: cameraId ? Number(cameraId) : undefined,
        notes: notes || undefined,
      })
      setFile(null)
      setLabel('')
      setNotes('')
      setMessage(
        verdict === 'POSITIVE'
          ? 'Vídeo salvo: a IA vai usar como exemplo do movimento certo.'
          : 'Vídeo salvo: a IA vai usar como exemplo de alerta que NÃO deve repetir.',
      )
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no upload')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-4 rounded-xl border border-sg-border bg-sg-card/90 p-4">
      <h2 className="font-display text-lg font-semibold">Treino com vídeos de ações</h2>
      <p className="mt-1 text-xs text-sg-muted">
        Envie um vídeo curto (até ~200&nbsp;MB, formatos mp4/webm/mov) e diga se a IA deve{' '}
        <strong className="text-sg-text">aprender este movimento</strong> ou se foi um{' '}
        <strong className="text-sg-text">alerta errado</strong>. Com vários exemplos errados, o sistema fica mais
        criterioso. O retreino completo do modelo ainda é etapa offline.
      </p>

      <form onSubmit={(e) => void handleUpload(e)} className="mt-3 grid gap-2 md:grid-cols-2">
        <input
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,video/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm md:col-span-2"
        />
        <select
          value={alertType}
          onChange={(e) => setAlertType(e.target.value)}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        >
          {ALERT_TYPE_OPTIONS.filter((o) => o.value !== 'CUSTOM_BEHAVIOR').map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <label className="text-xs text-sg-muted md:col-span-1">
          Tipo do exemplo
          <select
            value={verdict}
            onChange={(e) => setVerdict(e.target.value as 'POSITIVE' | 'NEGATIVE')}
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm text-sg-text"
          >
            <option value="POSITIVE">Sim — quero que a IA aprenda este movimento</option>
            <option value="NEGATIVE">Não — isto foi um alerta errado (falso positivo)</option>
          </select>
        </label>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Nome do exemplo (opcional)"
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        />
        <select
          value={cameraId}
          onChange={(e) => setCameraId(e.target.value)}
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm"
        >
          <option value="">Câmera (opcional)</option>
          {cameras.map((cam) => (
            <option key={cam.id} value={cam.id}>
              {cam.name}
            </option>
          ))}
        </select>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Observação"
          className="rounded-lg border border-sg-border bg-sg-bg px-3 py-2 text-sm md:col-span-2"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-sg-blue px-3 py-2 text-sm font-medium text-white disabled:opacity-60 md:col-span-2"
        >
          {saving ? 'Enviando…' : 'Enviar vídeo de treino'}
        </button>
      </form>

      {message ? <p className="mt-2 text-xs text-emerald-400">{message}</p> : null}
      {error ? <p className="mt-2 text-xs text-sg-red">{error}</p> : null}

      <div className="mt-4 space-y-2">
        {samples.length === 0 ? (
          <p className="text-xs text-sg-muted">Nenhum vídeo de treino ainda.</p>
        ) : (
          samples.map((sample) => (
            <div
              key={sample.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sg-border p-3 text-sm"
            >
              <div>
                <p className="font-medium">
                  {sample.label} · {sample.alertTypeLabel}
                </p>
                <p className="text-xs text-sg-muted">
                  {sample.verdict === 'POSITIVE' ? 'Aprender este movimento' : 'Alerta errado'} ·{' '}
                  {sample.cameraName || 'sem câmera'} · {formatDateTime(sample.createdAt)}
                </p>
                <a
                  href={sample.mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-sg-blue hover:underline"
                >
                  Abrir mídia
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  void deleteTrainingSample(sample.id)
                    .then(() => reload())
                    .catch((err) => setError(err instanceof Error ? err.message : 'Falha ao excluir'))
                }}
                className="rounded-lg border border-sg-red/40 px-2 py-1 text-xs text-sg-red"
              >
                Excluir
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  )
}

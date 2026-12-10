import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Search, ShieldCheck, XCircle } from 'lucide-react'
import { SelectField } from '../ui/SelectField'
import { TextField } from '../ui/TextField'
import {
  createCompanyCamera,
  fetchCompanyStores,
  fetchCustomers,
  fetchGateways,
} from '../../services/companyService'
import { configureCameraRtsp, testCameraRtsp } from '../../services/cameraSetupService'
import { FABRICANTES, buildSubstreamPath, isIpv4 } from '../../utils/rtspPaths'
import type { CompanyStoreItem, CustomerItem, GatewayItem } from '../../types/company'

const STEPS = ['Cliente', 'Buscar na rede', 'Usuário do gravador', 'Testar e escolher']

type ChannelState = 'idle' | 'running' | 'ok' | 'fail'

interface Channel {
  canal: number
  nome: string
  marcado: boolean
  state: ChannelState
  message?: string
  cameraId?: number
}

interface Props {
  onClose: () => void
  onSaved: () => void
}

function makeChannels(total: number, previous: Channel[] = []): Channel[] {
  return Array.from({ length: total }, (_, i) => {
    const canal = i + 1
    return previous.find((c) => c.canal === canal) ?? { canal, nome: `Canal ${canal}`, marcado: canal <= 2, state: 'idle' }
  })
}

function shortId() {
  return Math.random().toString(36).slice(2, 6).toUpperCase()
}

/**
 * Assistente "Adicionar câmeras" (issue P4), em 4 passos como na maquete do planejamento.
 * A busca automática pelo gateway (ONVIF + portas 554, 80, 8000, 37777) ainda não existe:
 * depende do gateway WireGuard (Fase 1). Até lá, o passo 2 pede o IP do gravador.
 */
export function AddCamerasWizard({ onClose, onSaved }: Props) {
  const [step, setStep] = useState(0)
  const [customers, setCustomers] = useState<CustomerItem[]>([])
  const [stores, setStores] = useState<CompanyStoreItem[]>([])
  const [gateways, setGateways] = useState<GatewayItem[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [customerId, setCustomerId] = useState('')
  const [storeId, setStoreId] = useState('')
  const [host, setHost] = useState('')
  const [fabricante, setFabricante] = useState(FABRICANTES[0].id)
  const [porta, setPorta] = useState('554')
  const [totalCanais, setTotalCanais] = useState('4')
  const [usuario, setUsuario] = useState('ia-leitura')
  const [senha, setSenha] = useState('')
  const [channels, setChannels] = useState<Channel[]>(() => makeChannels(4))

  useEffect(() => {
    void Promise.all([fetchCustomers(), fetchCompanyStores(), fetchGateways()])
      .then(([cu, st, gw]) => {
        setCustomers(cu)
        setStores(st)
        setGateways(gw)
      })
      .catch((ex) => setError(ex instanceof Error ? ex.message : 'Falha ao carregar clientes'))
  }, [])

  const customerOptions = useMemo(() => customers.map((c) => ({ value: String(c.id), label: c.name })), [customers])
  const storeOptions = useMemo(
    () =>
      stores
        .filter((s) => !customerId || String(s.customerId ?? '') === customerId)
        .map((s) => ({ value: String(s.id), label: s.name })),
    [stores, customerId],
  )
  const customerGateways = gateways.filter((g) => String(g.customerId) === customerId)
  const gatewayOnline = customerGateways.some((g) => g.status === 'ONLINE')
  const store = stores.find((s) => String(s.id) === storeId)

  const canalCount = Math.min(32, Math.max(1, Number(totalCanais) || 1))
  const portaNum = Number(porta)
  const marcados = channels.filter((c) => c.marcado)
  const finished = marcados.length > 0 && marcados.every((c) => c.state === 'ok' || c.state === 'fail')
  const hasFail = marcados.some((c) => c.state === 'fail')

  const stepError = (() => {
    if (step === 0 && (!customerId || !storeId)) return 'Escolha o cliente e a loja.'
    if (step === 1 && !isIpv4(host)) return 'Informe o IP do gravador na rede do cliente (ex.: 192.168.1.108).'
    if (step === 1 && !(portaNum >= 1 && portaNum <= 65535)) return 'Porta inválida. Na maioria dos gravadores é 554.'
    if (step === 2 && (!usuario.trim() || !senha)) return 'Informe o usuário e a senha do gravador.'
    return null
  })()

  const next = () => {
    if (stepError) {
      setError(stepError)
      return
    }
    setError(null)
    if (step === 1) setChannels((prev) => makeChannels(canalCount, prev))
    setStep((s) => Math.min(3, s + 1))
  }

  const patchChannel = (canal: number, patch: Partial<Channel>) =>
    setChannels((prev) => prev.map((c) => (c.canal === canal ? { ...c, ...patch } : c)))

  const testarESalvar = async () => {
    if (!store || !marcados.length) return
    setBusy(true)
    setError(null)
    for (const ch of marcados) {
      if (ch.state === 'ok') continue
      patchChannel(ch.canal, { state: 'running', message: 'Cadastrando…' })
      try {
        let cameraId = ch.cameraId
        if (!cameraId) {
          const cam = await createCompanyCamera({
            storeId: store.id,
            name: ch.nome.trim() || `Canal ${ch.canal}`,
            identifier: `CLI${customerId}-L${store.id}-CH${String(ch.canal).padStart(2, '0')}-${shortId()}`,
            location: store.name,
            type: 'BULLET',
            status: 'OFFLINE',
            description: `Canal ${ch.canal} do gravador ${host} (assistente)`,
          })
          cameraId = cam.id
          patchChannel(ch.canal, { cameraId })
        }
        patchChannel(ch.canal, { message: 'Gravando endereço do subfluxo…' })
        await configureCameraRtsp(cameraId, {
          host: host.trim(),
          port: portaNum,
          path: buildSubstreamPath(fabricante, ch.canal),
          username: usuario.trim(),
          password: senha,
        })
        patchChannel(ch.canal, { message: 'Testando a imagem…' })
        const res = await testCameraRtsp(cameraId)
        patchChannel(ch.canal, { state: res.success ? 'ok' : 'fail', message: res.message })
      } catch (ex) {
        const msg = ex instanceof Error ? ex.message : 'Falha'
        patchChannel(ch.canal, {
          state: 'fail',
          message: /403|Forbidden|negado/i.test(msg)
            ? 'Sem permissão para gravar o RTSP com este perfil (hoje o backend exige ADMIN).'
            : msg,
        })
      }
    }
    setBusy(false)
    onSaved()
  }

  return (
    <section className="rounded-xl border border-sg-blue/40 bg-sg-card/95 p-4 md:p-5" aria-label="Assistente para adicionar câmeras">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-sg-text">Adicionar câmeras</h2>
          <p className="text-sm text-sg-muted">Sem digitar endereço de vídeo: o painel monta o RTSP do subfluxo pelo fabricante.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg border border-sg-border px-3 py-1.5 text-sm text-sg-muted hover:text-sg-text">
          Fechar
        </button>
      </div>

      <ol className="mt-4 flex flex-wrap gap-2 text-xs">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`rounded-full px-3 py-1 ${i === step ? 'bg-sg-blue/20 font-semibold text-sg-blue' : i < step ? 'bg-sg-green/10 text-sg-green' : 'bg-sg-bg text-sg-muted'}`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <div className="mt-4 space-y-3">
        {step === 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Cliente"
              value={customerId}
              onChange={(v) => {
                setCustomerId(v)
                setStoreId('')
              }}
              options={customerOptions}
              emptyLabel="Selecione"
            />
            <SelectField label="Loja" value={storeId} onChange={setStoreId} options={storeOptions} emptyLabel="Selecione" />
            {customerId ? (
              <p className={`text-xs sm:col-span-2 ${gatewayOnline ? 'text-sg-green' : 'text-sg-amber'}`}>
                {gatewayOnline
                  ? 'Gateway do cliente online.'
                  : customerGateways.length
                    ? 'O gateway deste cliente não está online. O teste do passo 4 só funciona se o servidor alcançar o gravador.'
                    : 'Este cliente ainda não tem gateway cadastrado.'}
              </p>
            ) : null}
          </div>
        ) : null}

        {step === 1 ? (
          <>
            <div className="flex gap-2 rounded-lg border border-dashed border-sg-amber/60 bg-sg-amber/10 p-3 text-sm text-sg-text">
              <Search size={16} className="mt-0.5 shrink-0 text-sg-amber" />
              <p>
                <strong className="text-sg-amber">Pendente (Fase 1):</strong> a busca automática pelo gateway (ONVIF e portas 554, 80, 8000
                e 37777) depende do gateway WireGuard. Enquanto isso, informe o IP do gravador na rede do cliente.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="IP do gravador ou da câmera" value={host} onChange={setHost} placeholder="192.168.1.108" required />
              <SelectField
                label="Fabricante"
                value={fabricante}
                onChange={(v) => {
                  setFabricante(v)
                  setPorta(String(FABRICANTES.find((f) => f.id === v)?.porta ?? 554))
                }}
                options={FABRICANTES.map((f) => ({ value: f.id, label: f.label }))}
                allowEmpty={false}
              />
              <TextField label="Porta RTSP" value={porta} onChange={setPorta} hint="Quase sempre 554." />
              <TextField label="Quantos canais o gravador tem" value={totalCanais} onChange={setTotalCanais} hint="Câmera IP avulsa: 1. DVR: 4, 8 ou 16." />
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div className="flex gap-2 rounded-lg border border-sg-border bg-sg-bg/60 p-3 text-sm text-sg-text">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-sg-green" />
              <p>
                Peça ao cliente para criar no gravador um <strong>usuário só de visualização</strong> para nós. A senha vai cifrada para o
                servidor e nunca volta para a tela.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Usuário" value={usuario} onChange={setUsuario} autoComplete="off" required />
              <TextField label="Senha" value={senha} onChange={setSenha} type="password" revealable autoComplete="new-password" required />
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <p className="text-sm text-sg-muted">
              Marque os canais que serão monitorados. O painel cadastra cada um em <strong className="text-sg-text">{store?.name}</strong>, grava
              o endereço do subfluxo e testa a imagem.
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {channels.map((c) => (
                <li key={c.canal} className="rounded-lg border border-sg-border bg-sg-bg/60 p-3">
                  <div className="flex items-center gap-2">
                    <input
                      id={`canal-${c.canal}`}
                      type="checkbox"
                      checked={c.marcado}
                      disabled={busy || c.state === 'ok'}
                      onChange={(e) => patchChannel(c.canal, { marcado: e.target.checked })}
                      className="h-4 w-4"
                    />
                    <label htmlFor={`canal-${c.canal}`} className="sr-only">
                      Monitorar canal {c.canal}
                    </label>
                    <input
                      aria-label={`Nome do canal ${c.canal}`}
                      value={c.nome}
                      disabled={busy || Boolean(c.cameraId)}
                      onChange={(e) => patchChannel(c.canal, { nome: e.target.value })}
                      className="min-w-0 flex-1 rounded border border-sg-border bg-sg-bg px-2 py-1 text-sm text-sg-text"
                    />
                    {c.state === 'running' ? <Loader2 size={16} className="animate-spin text-sg-blue" /> : null}
                    {c.state === 'ok' ? <CheckCircle2 size={16} className="text-sg-green" /> : null}
                    {c.state === 'fail' ? <XCircle size={16} className="text-sg-red" /> : null}
                  </div>
                  {c.message ? (
                    <p className={`mt-1 text-xs ${c.state === 'fail' ? 'text-sg-red' : c.state === 'ok' ? 'text-sg-green' : 'text-sg-muted'}`}>
                      {c.message}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-2 text-xs text-sg-muted">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-sg-amber" />
              A foto de cada canal aparece no card da câmera depois que o SmartGuard iniciar a análise (ligação automática: issue I2).
            </p>
          </>
        ) : null}

        {error ? <p className="text-sm text-sg-red">{error}</p> : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {step > 0 && !busy ? (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="rounded-lg border border-sg-border px-3 py-2 text-sm text-sg-text">
            Voltar
          </button>
        ) : null}
        {step < 3 ? (
          <button type="button" onClick={next} className="rounded-lg bg-sg-blue px-4 py-2 text-sm font-semibold text-white">
            Continuar
          </button>
        ) : (
          <>
            {!finished || hasFail ? (
              <button
                type="button"
                disabled={busy || !marcados.length}
                onClick={() => void testarESalvar()}
                className="inline-flex items-center gap-2 rounded-lg bg-sg-green px-4 py-2 text-sm font-semibold text-[#06210f] disabled:opacity-50"
              >
                {busy ? <Loader2 size={14} className="animate-spin" /> : null}
                {hasFail ? 'Tentar de novo os que falharam' : `Testar e salvar ${marcados.length} ${marcados.length === 1 ? 'canal' : 'canais'}`}
              </button>
            ) : null}
            {finished && !busy ? (
              <button type="button" onClick={onClose} className="rounded-lg border border-sg-border px-4 py-2 text-sm text-sg-text">
                Concluir
              </button>
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}

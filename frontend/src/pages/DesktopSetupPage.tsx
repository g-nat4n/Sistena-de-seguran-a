import { useEffect, useState } from 'react'
import { DeviceCameraPanel } from '../components/cameras/DeviceCameraPanel'

type Cfg = {
  mode: string
  apiPort: number
  keepApiOnExit: boolean
  lanEnabled: boolean
  lanUiPort: number
  remoteGatewayEnabled: boolean
  remoteViewerBaseUrl: string
  gatewayDeviceKey: string
  dataDir?: string
  instanceId?: string
  installRoot?: string
}

type DesktopApi = {
  getConfig: () => Promise<Cfg>
  saveConfig: (c: Partial<Cfg>) => Promise<Cfg>
  openDataDir: () => Promise<void>
  resetLocalData: () => Promise<{ ok: boolean }>
  checkForUpdates?: () => Promise<{ ok: boolean; error?: string }>
  installUpdate?: () => Promise<{ ok: boolean }>
  getUpdateStatus?: () => Promise<{
    checking?: boolean
    available?: boolean
    downloaded?: boolean
    version?: string | null
    message?: string | null
  }>
  getLanInfo?: () => Promise<{
    ips: string[]
    uiPort: number
    apiPort: number
    uiUrls: string[]
    apiUrls: string[]
  }>
}

export function DesktopSetupPage() {
  const [cfg, setCfg] = useState<Cfg>({
    mode: 'standalone',
    apiPort: 8080,
    keepApiOnExit: false,
    lanEnabled: true,
    lanUiPort: 4173,
    remoteGatewayEnabled: true,
    remoteViewerBaseUrl: '',
    gatewayDeviceKey: '',
  })
  const [lanInfo, setLanInfo] = useState<{
    ips: string[]
    uiPort: number
    apiPort: number
    uiUrls: string[]
    apiUrls: string[]
  } | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const desktop = (window as unknown as { smartguardDesktop?: DesktopApi }).smartguardDesktop

  useEffect(() => {
    desktop?.getConfig?.().then((c) =>
      setCfg({
        mode: 'standalone',
        apiPort: Number(c.apiPort) || 8080,
        keepApiOnExit: Boolean(c.keepApiOnExit),
        lanEnabled: Boolean(c.lanEnabled ?? true),
        lanUiPort: Number(c.lanUiPort) || 4173,
        remoteGatewayEnabled: Boolean(c.remoteGatewayEnabled ?? true),
        remoteViewerBaseUrl: String(c.remoteViewerBaseUrl || ''),
        gatewayDeviceKey: String(c.gatewayDeviceKey || ''),
        dataDir: c.dataDir,
        instanceId: c.instanceId,
        installRoot: c.installRoot,
      }),
    )
    desktop?.getLanInfo?.().then(setLanInfo).catch(() => undefined)
  }, [desktop])

  useEffect(() => {
    if (window.location.hash === '#webcam') {
      window.setTimeout(() => {
        document.getElementById('webcam')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 120)
    }
  }, [])

  if (!desktop) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="font-display text-2xl font-bold">Este computador</h1>
        <p className="text-sm text-sg-muted">
          Configuração avançada do app Windows fica no Electron. A webcam de teste deste dispositivo está abaixo.
        </p>
        <div id="webcam">
          <DeviceCameraPanel />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="font-display text-2xl font-bold">Este computador</h1>
      <p className="text-sm text-sg-muted">
        Cada pasta/instalação do SmartGuard tem <strong>banco e usuários separados</strong>.
        O app não reutiliza login de outra instalação que estava aberta.
      </p>

      <div className="rounded-xl border border-sg-border bg-sg-card/70 p-4 text-sm text-sg-muted">
        <p>
          <span className="text-sg-text">Modo:</span> standalone (independente)
        </p>
        <p className="mt-1 break-all">
          <span className="text-sg-text">Instância:</span> {cfg.instanceId || '—'}
        </p>
        <p className="mt-1 break-all">
          <span className="text-sg-text">Pasta de dados:</span>{' '}
          {cfg.dataDir || '%ProgramData%\\SmartGuard\\instances\\…\\data'}
        </p>
      </div>

      <label className="block text-sm">
        Porta da API local
        <input
          type="number"
          className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2"
          value={cfg.apiPort}
          onChange={(e) => setCfg({ ...cfg, apiPort: Number(e.target.value) })}
        />
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={cfg.keepApiOnExit}
          onChange={(e) => setCfg({ ...cfg, keepApiOnExit: e.target.checked })}
        />
        Manter API rodando ao fechar a janela (não recomendado se troca de instalação no mesmo PC)
      </label>

      <div className="rounded-xl border border-sg-border bg-sg-card/70 p-4">
        <p className="text-sm font-medium text-sg-text">Acesso pela mesma rede (celular/outro PC)</p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={cfg.lanEnabled}
            onChange={(e) => setCfg({ ...cfg, lanEnabled: e.target.checked })}
          />
          Habilitar acesso LAN
        </label>
        <label className="mt-3 block text-sm">
          Porta da interface LAN (PWA)
          <input
            type="number"
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2"
            value={cfg.lanUiPort}
            onChange={(e) => setCfg({ ...cfg, lanUiPort: Number(e.target.value) })}
          />
        </label>
        {lanInfo?.uiUrls?.length ? (
          <div className="mt-3 text-xs text-sg-muted">
            <p className="mb-1 text-sg-text">Links para abrir no celular (mesma Wi-Fi):</p>
            {lanInfo.uiUrls.map((url) => (
              <p key={url} className="break-all">{url}</p>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-sg-muted">
            Nenhum IP de rede detectado ainda. Conecte o servidor em uma rede local e tente salvar.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-sg-border bg-sg-card/70 p-4">
        <p className="text-sm font-medium text-sg-text">Gateway cloud (MikroTik / VPN)</p>
        <p className="mt-1 text-xs text-sg-muted">
          Cole a deviceKey gerada no painel cloud neste site. Sem isso o painel não lê câmeras/alertas da loja.
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={cfg.remoteGatewayEnabled}
            onChange={(e) => setCfg({ ...cfg, remoteGatewayEnabled: e.target.checked })}
          />
          Habilitar gateway remoto
        </label>
        <label className="mt-3 block text-sm">
          deviceKey do painel
          <input
            type="text"
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2 font-mono text-xs"
            value={cfg.gatewayDeviceKey}
            onChange={(e) => setCfg({ ...cfg, gatewayDeviceKey: e.target.value })}
            placeholder="cole a chave do Sites / Gateways"
            autoComplete="off"
          />
        </label>
        <label className="mt-3 block text-sm">
          URL do viewer (MediaMTX) na VPN
          <input
            type="text"
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2 font-mono text-xs"
            value={cfg.remoteViewerBaseUrl}
            onChange={(e) => setCfg({ ...cfg, remoteViewerBaseUrl: e.target.value })}
            placeholder="http://10.10.0.2:8889"
          />
        </label>
      </div>

      <div className="rounded-xl border border-sg-border bg-sg-card/70 p-4">
        <p className="text-sm font-medium text-sg-text">Atualizações</p>
        <p className="mt-1 text-xs text-sg-muted">
          O app verifica novas versões no GitHub Releases. Quando baixar, reinicie para aplicar.
        </p>
        <button
          type="button"
          className="mt-3 rounded-lg border border-sg-border px-4 py-2 text-sm text-sg-text hover:border-sg-blue/50"
          onClick={async () => {
            setSaved('Verificando atualização…')
            try {
              const result = await desktop.checkForUpdates?.()
              if (result && 'error' in result && result.error) {
                setSaved(String(result.error))
              } else {
                const st = await desktop.getUpdateStatus?.()
                setSaved(st?.message || 'Verificação concluída.')
              }
            } catch (err) {
              setSaved(err instanceof Error ? err.message : 'Falha ao verificar')
            }
          }}
        >
          Verificar atualização agora
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-lg bg-sg-blue px-4 py-2 text-sm font-semibold text-white"
          onClick={async () => {
            await desktop.saveConfig({
              mode: 'standalone',
              apiPort: cfg.apiPort,
              keepApiOnExit: cfg.keepApiOnExit,
              lanEnabled: cfg.lanEnabled,
              lanUiPort: cfg.lanUiPort,
              remoteGatewayEnabled: cfg.remoteGatewayEnabled,
              remoteViewerBaseUrl: cfg.remoteViewerBaseUrl,
              gatewayDeviceKey: cfg.gatewayDeviceKey,
            })
            const info = await desktop.getLanInfo?.()
            if (info) setLanInfo(info)
            setSaved('Salvo. Reinicie o app se mudou API, LAN ou deviceKey do gateway.')
          }}
        >
          Salvar
        </button>
        <button
          type="button"
          className="rounded-lg border border-sg-border px-4 py-2 text-sm text-sg-text"
          onClick={() => desktop.openDataDir()}
        >
          Abrir pasta do banco
        </button>
      </div>

      <div className="rounded-xl border border-sg-red/40 bg-sg-red/5 p-4">
        <p className="text-sm font-medium text-sg-red">Zerar esta instalação</p>
        <p className="mt-1 text-xs text-sg-muted">
          Apaga usuários e banco só desta instalação e volta para o cadastro do administrador.
        </p>
        <button
          type="button"
          disabled={busy}
          className="mt-3 rounded-lg border border-sg-red/50 px-4 py-2 text-sm text-sg-red disabled:opacity-50"
          onClick={async () => {
            const ok = window.confirm(
              'Apagar todos os usuários e dados desta instalação? Você vai precisar cadastrar o admin de novo.',
            )
            if (!ok) return
            setBusy(true)
            setSaved(null)
            try {
              await desktop.resetLocalData()
              setSaved('Dados apagados. Feche e abra o SmartGuard de novo.')
              window.setTimeout(() => window.location.reload(), 800)
            } catch (err) {
              setSaved(err instanceof Error ? err.message : 'Falha ao zerar dados')
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Apagando…' : 'Apagar dados e recomeçar'}
        </button>
      </div>

      {saved && <p className="text-sm text-sg-green">{saved}</p>}

      <div id="webcam" className="pt-2">
        <h2 className="mb-2 font-display text-lg font-semibold">Webcam deste PC (teste)</h2>
        <p className="mb-3 text-xs text-sg-muted">
          Uso auxiliar para testar movimento neste notebook/celular. As câmeras Intelbras ficam em Monitoramento.
        </p>
        <DeviceCameraPanel />
      </div>
    </div>
  )
}

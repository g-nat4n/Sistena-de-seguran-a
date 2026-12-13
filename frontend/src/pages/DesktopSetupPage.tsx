import { useEffect, useState } from 'react'
import { DeviceCameraPanel } from '../components/cameras/DeviceCameraPanel'
import { api } from '../services/api'

type Cfg = {
  mode: string
  apiPort: number
  keepApiOnExit: boolean
  lanEnabled: boolean
  lanUiPort: number
  remoteGatewayEnabled: boolean
  remoteViewerBaseUrl: string
  gatewayDeviceKey: string
  cloudGatewayEnabled: boolean
  cloudApiBaseUrl: string
  dataDir?: string
  instanceId?: string
  installRoot?: string
}

type CloudGwStatus = {
  enabled?: boolean
  configured?: boolean
  apiBaseUrl?: string | null
  deviceKeySet?: boolean
  lastAttemptAt?: string | null
  lastSuccessAt?: string | null
  lastError?: string | null
  lastHttpStatus?: number | null
  online?: boolean
  ok?: boolean
  message?: string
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
    preferredIp?: string
    hasVpnIp?: boolean
    uiPort: number
    apiPort: number
    uiUrls: string[]
    apiUrls: string[]
    cloudApiUrl?: string
    cloudViewerUrl?: string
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
    cloudGatewayEnabled: false,
    cloudApiBaseUrl: '',
  })
  const [lanInfo, setLanInfo] = useState<{
    ips: string[]
    preferredIp?: string
    hasVpnIp?: boolean
    uiPort: number
    apiPort: number
    uiUrls: string[]
    apiUrls: string[]
    cloudApiUrl?: string
    cloudViewerUrl?: string
  } | null>(null)
  const [vpnIp, setVpnIp] = useState('')
  const [saved, setSaved] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cloudGw, setCloudGw] = useState<CloudGwStatus | null>(null)
  const desktop = (window as unknown as { smartguardDesktop?: DesktopApi }).smartguardDesktop

  const cloudApiUrl = vpnIp ? `http://${vpnIp}:${cfg.apiPort || 8080}/api` : lanInfo?.cloudApiUrl || ''
  const cloudViewerUrl = vpnIp ? `http://${vpnIp}:8889` : lanInfo?.cloudViewerUrl || ''

  const refreshCloudGw = async () => {
    try {
      const { data } = await api.get<CloudGwStatus>('/local/cloud-gateway/status')
      setCloudGw(data)
    } catch {
      setCloudGw(null)
    }
  }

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
        cloudGatewayEnabled: Boolean(c.cloudGatewayEnabled ?? false),
        cloudApiBaseUrl: String(c.cloudApiBaseUrl || ''),
        dataDir: c.dataDir,
        instanceId: c.instanceId,
        installRoot: c.installRoot,
      }),
    )
    void refreshCloudGw()
    desktop?.getLanInfo?.()
      .then((info) => {
        setLanInfo(info)
        if (info.preferredIp) setVpnIp(info.preferredIp)
      })
      .catch(() => undefined)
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

      <div className="rounded-xl border border-sg-blue/40 bg-sg-blue/5 p-4">
        <p className="text-sm font-medium text-sg-text">Gateway → Nuvem (recomendado)</p>
        <p className="mt-1 text-xs text-sg-muted">
          Este PC envia heartbeat para a API SmartGuard na Hostinger. Sem WireGuard: a loja conecta de saída.
          No painel, cadastre o site e cole a <strong>deviceKey</strong> gerada lá (ou a mesma chave nos dois lados).
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={cfg.cloudGatewayEnabled}
            onChange={(e) => setCfg({ ...cfg, cloudGatewayEnabled: e.target.checked })}
          />
          Enviar heartbeat para a nuvem
        </label>
        <label className="mt-3 block text-sm">
          URL da API na nuvem
          <input
            type="text"
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2 font-mono text-xs"
            value={cfg.cloudApiBaseUrl}
            onChange={(e) => setCfg({ ...cfg, cloudApiBaseUrl: e.target.value })}
            placeholder="https://api.seudominio.com/api ou http://IP:8080/api"
            autoComplete="off"
          />
        </label>
        <label className="mt-3 block text-sm">
          deviceKey (mesmo valor do painel SmartGuard Cloud)
          <input
            type="text"
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2 font-mono text-xs"
            value={cfg.gatewayDeviceKey}
            onChange={(e) => setCfg({ ...cfg, gatewayDeviceKey: e.target.value })}
            placeholder="cole a deviceKey do gateway no painel"
            autoComplete="off"
          />
        </label>
        <div className="mt-3 rounded-lg border border-sg-border bg-black/20 p-3 text-xs text-sg-muted">
          <p>
            Status:{' '}
            <span className={cloudGw?.online ? 'text-sg-green' : 'text-sg-amber'}>
              {cloudGw?.online ? 'ONLINE (heartbeat recente)' : cloudGw?.configured ? 'aguardando / offline' : 'não configurado'}
            </span>
          </p>
          {cloudGw?.lastSuccessAt ? (
            <p className="mt-1">Último OK: {new Date(cloudGw.lastSuccessAt).toLocaleString()}</p>
          ) : null}
          {cloudGw?.lastError ? <p className="mt-1 text-sg-amber">Erro: {cloudGw.lastError}</p> : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-lg border border-sg-border px-3 py-2 text-xs text-sg-text"
            onClick={() => void refreshCloudGw().then(() => setSaved('Status do heartbeat atualizado'))}
          >
            Atualizar status
          </button>
          <button
            type="button"
            className="rounded-lg bg-sg-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            disabled={!cfg.cloudApiBaseUrl || !cfg.gatewayDeviceKey}
            onClick={async () => {
              setSaved('Enviando heartbeat…')
              try {
                const { data } = await api.post<CloudGwStatus>('/local/cloud-gateway/heartbeat')
                setCloudGw(data)
                setSaved(data.ok ? 'Heartbeat OK — gateway deve aparecer ONLINE no painel' : data.message || 'Falha')
              } catch (err) {
                setSaved(
                  err instanceof Error
                    ? err.message
                    : 'Falha. Salve a config, reinicie o app e tente de novo.',
                )
              }
            }}
          >
            Testar heartbeat agora
          </button>
        </div>
        <p className="mt-2 text-[11px] text-sg-muted">
          Após salvar URL/key/flag, reinicie o app para a API local aplicar o job a cada 30s.
        </p>
      </div>

      <div className="rounded-xl border border-sg-border bg-sg-card/70 p-4">
        <p className="text-sm font-medium text-sg-text">Pacote legado (VPN / WireGuard)</p>
        <p className="mt-1 text-xs text-sg-muted">
          Opcional se a nuvem precisar alcançar o PC. Preferência do produto: bloco Gateway → Nuvem acima.
        </p>
        {!lanInfo?.hasVpnIp ? (
          <p className="mt-3 rounded-lg border border-sg-amber/40 bg-sg-amber/10 px-3 py-2 text-xs text-sg-amber">
            WireGuard/VPN não detectada neste PC agora. Conecte o túnel e atualize o IP abaixo.
          </p>
        ) : null}
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={cfg.remoteGatewayEnabled}
            onChange={(e) => setCfg({ ...cfg, remoteGatewayEnabled: e.target.checked })}
          />
          Habilitar gateway remoto
        </label>
        <label className="mt-3 block text-sm">
          IP do PC na VPN (WireGuard)
          <select
            className="mt-1 w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2 font-mono text-xs"
            value={vpnIp}
            onChange={(e) => {
              const ip = e.target.value
              setVpnIp(ip)
              setCfg((c) => ({ ...c, remoteViewerBaseUrl: ip ? `http://${ip}:8889` : '' }))
            }}
          >
            <option value="">Selecione o IP</option>
            {(lanInfo?.ips || []).map((ip) => (
              <option key={ip} value={ip}>
                {ip}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          deviceKey (cole a mesma no painel)
          <div className="mt-1 flex gap-2">
            <input
              type="text"
              className="w-full rounded-lg border border-sg-border bg-sg-card px-3 py-2 font-mono text-xs"
              value={cfg.gatewayDeviceKey}
              onChange={(e) => setCfg({ ...cfg, gatewayDeviceKey: e.target.value })}
              placeholder="gere ou cole a chave"
              autoComplete="off"
            />
            <button
              type="button"
              className="shrink-0 rounded-lg border border-sg-border px-3 py-2 text-xs text-sg-text"
              onClick={() => {
                const key = crypto.randomUUID().replace(/-/g, '')
                setCfg((c) => ({
                  ...c,
                  gatewayDeviceKey: key,
                  remoteViewerBaseUrl: vpnIp ? `http://${vpnIp}:8889` : c.remoteViewerBaseUrl,
                  remoteGatewayEnabled: true,
                }))
                setSaved('deviceKey gerada. Salve e copie o pacote para o painel.')
              }}
            >
              Gerar
            </button>
          </div>
        </label>
        <div className="mt-3 space-y-2 rounded-lg border border-sg-border bg-black/20 p-3 text-xs">
          <p className="text-sg-text">Cole no painel cloud:</p>
          <p className="break-all font-mono text-sg-muted">apiBaseUrl: {cloudApiUrl || '—'}</p>
          <p className="break-all font-mono text-sg-muted">viewerBaseUrl: {cloudViewerUrl || '—'}</p>
          <p className="break-all font-mono text-sg-muted">deviceKey: {cfg.gatewayDeviceKey || '—'}</p>
          <button
            type="button"
            className="mt-1 rounded-lg bg-sg-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            disabled={!cloudApiUrl || !cfg.gatewayDeviceKey}
            onClick={async () => {
              const pack = [
                `apiBaseUrl=${cloudApiUrl}`,
                `viewerBaseUrl=${cloudViewerUrl}`,
                `deviceKey=${cfg.gatewayDeviceKey}`,
              ].join('\n')
              try {
                await navigator.clipboard.writeText(pack)
                setSaved('Pacote copiado. No painel: Gateways → Registrar site → cole esses campos.')
              } catch {
                setSaved(pack)
              }
            }}
          >
            Copiar pacote
          </button>
        </div>
        <label className="mt-3 block text-sm">
          URL do viewer (MediaMTX) salva neste PC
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
              cloudGatewayEnabled: cfg.cloudGatewayEnabled,
              cloudApiBaseUrl: cfg.cloudApiBaseUrl,
            })
            const info = await desktop.getLanInfo?.()
            if (info) setLanInfo(info)
            setSaved('Salvo. Reinicie o app se mudou API, LAN, nuvem ou deviceKey.')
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

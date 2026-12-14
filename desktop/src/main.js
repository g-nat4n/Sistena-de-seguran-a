const { app, BrowserWindow, ipcMain, shell, Menu, Notification, nativeImage } = require('electron')
const path = require('path')
const http = require('http')
const https = require('https')
const os = require('os')
const { spawn, spawnSync } = require('child_process')
const fs = require('fs')
const { loadConfig, saveConfig, dataDir, logsDir, instanceRoot, legacyDataDir } = require('./config')

let splashWindow = null
let mainWindow = null
let toastWindow = null
let localApiProcess = null
let localVisionProcess = null
let localMediaMtxProcess = null
let lanUiServer = null
let config = null
let startedApiByApp = false
let startedVisionByApp = false
let startedMediaMtxByApp = false

// Evita duas janelas brigando pelas portas 8080/8090
const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  app.quit()
}

function focusMainWindow(alertId) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  if (alertId) {
    mainWindow.webContents.send('notification-clicked', { alertId: String(alertId) })
  }
}

function closeToastWindow() {
  if (toastWindow && !toastWindow.isDestroyed()) {
    toastWindow.close()
  }
  toastWindow = null
}

function showStyledToast({ title, body, alertId }) {
  closeToastWindow()

  const toastPath = path.join(__dirname, '..', 'toast', 'index.html')
  if (!fs.existsSync(toastPath)) {
    return false
  }

  const { width: screenW = 1280, height: screenH = 720 } =
    require('electron').screen.getPrimaryDisplay().workAreaSize
  const winW = 430
  const winH = 210
  const margin = 16

  toastWindow = new BrowserWindow({
    width: winW,
    height: winH,
    x: Math.max(0, screenW - winW - margin),
    y: Math.max(0, screenH - winH - margin),
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: true,
    show: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  })

  toastWindow.loadFile(toastPath, {
    query: {
      title: String(title || 'SmartGuard AI'),
      body: String(body || ''),
      alertId: alertId != null ? String(alertId) : '',
    },
  })
  toastWindow.once('ready-to-show', () => {
    if (toastWindow && !toastWindow.isDestroyed()) toastWindow.showInactive()
  })
  toastWindow.on('closed', () => {
    toastWindow = null
  })
  return true
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 480,
    height: 360,
    frame: false,
    resizable: false,
    show: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  })
  splashWindow.loadFile(path.join(__dirname, '..', 'splash', 'index.html'))
}

function sendSplash(channel, message) {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.webContents.send(channel, message)
  }
}

function healthCheck(baseUrl, timeoutMs = 2500) {
  return new Promise((resolve) => {
    try {
      const url = new URL(baseUrl.replace(/\/api\/?$/, '') + '/api/health')
      const req = http.get(url, { timeout: timeoutMs }, (res) => {
        let data = ''
        res.on('data', (c) => { data += c })
        res.on('end', () => {
          try {
            const json = JSON.parse(data)
            resolve(Boolean(json && (json.status === 'UP' || json.status === 'DEGRADED') && json.database === 'UP'))
          } catch {
            resolve(res.statusCode === 200)
          }
        })
      })
      req.on('timeout', () => { req.destroy(); resolve(false) })
      req.on('error', () => resolve(false))
    } catch {
      resolve(false)
    }
  })
}

function visionHealthCheck(timeoutMs = 2500) {
  return new Promise((resolve) => {
    try {
      const req = http.get('http://127.0.0.1:8090/health', { timeout: timeoutMs }, (res) => {
        resolve(res.statusCode === 200)
        res.resume()
      })
      req.on('timeout', () => { req.destroy(); resolve(false) })
      req.on('error', () => resolve(false))
    } catch {
      resolve(false)
    }
  })
}

function mediaMtxHealthCheck(timeoutMs = 2500) {
  return new Promise((resolve) => {
    try {
      const req = http.get('http://127.0.0.1:8889/', { timeout: timeoutMs }, (res) => {
        resolve(res.statusCode >= 200 && res.statusCode < 500)
        res.resume()
      })
      req.on('timeout', () => { req.destroy(); resolve(false) })
      req.on('error', () => resolve(false))
    } catch {
      resolve(false)
    }
  })
}

function isWin() {
  return process.platform === 'win32'
}

function javaBinName() {
  return isWin() ? 'java.exe' : 'java'
}

function resolveJava() {
  const javaName = javaBinName()
  const bundled = [
    path.join(process.resourcesPath || '', 'runtime', 'jre', 'bin', javaName),
    path.join(__dirname, '..', '..', 'windows', 'dist', 'runtime', 'jre', 'bin', javaName),
    path.join(__dirname, '..', '..', 'macos', 'dist', 'runtime', 'jre', 'bin', javaName),
  ].find((p) => fs.existsSync(p))
  if (bundled) return bundled

  const finder = isWin() ? 'where' : 'which'
  const which = spawnSync(finder, ['java'], { encoding: 'utf8', shell: isWin() })
  if (which.status === 0) {
    const first = which.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean)
    if (first && fs.existsSync(first)) return first
  }
  const home = process.env.JAVA_HOME
  if (home) {
    const candidate = path.join(home, 'bin', javaName)
    if (fs.existsSync(candidate)) return candidate
  }
  if (isWin()) {
    const extras = [
      'C:\\Program Files\\Eclipse Adoptium\\jdk-21\\bin\\java.exe',
      'C:\\Program Files\\Java\\jdk-21\\bin\\java.exe',
      'C:\\Program Files\\Microsoft\\jdk-21\\bin\\java.exe',
    ]
    return extras.find((p) => fs.existsSync(p)) || null
  }
  const macExtras = [
    '/Library/Java/JavaVirtualMachines/temurin-21.jre/Contents/Home/bin/java',
    '/opt/homebrew/opt/openjdk@21/bin/java',
  ]
  return macExtras.find((p) => fs.existsSync(p)) || null
}

function resolveApiJar() {
  const candidates = [
    path.join(process.resourcesPath || '', 'api', 'smartguard-api.jar'),
    path.join(__dirname, '..', '..', 'windows', 'dist', 'api', 'smartguard-api.jar'),
    path.join(__dirname, '..', '..', 'macos', 'dist', 'api', 'smartguard-api.jar'),
    path.join(__dirname, '..', '..', 'backend', 'target', 'smartguard-api-0.0.1-SNAPSHOT.jar'),
  ]
  return candidates.find((p) => fs.existsSync(p)) || null
}

function resolveVisionRoot() {
  const candidates = [
    path.join(process.resourcesPath || '', 'vision'),
    path.join(__dirname, '..', '..', 'windows', 'dist', 'vision'),
    path.join(__dirname, '..', '..', 'macos', 'dist', 'vision'),
    path.join(__dirname, '..', '..', 'ai'),
  ]
  return candidates.find((p) => fs.existsSync(path.join(p, 'app', 'main.py'))) || null
}

function resolveBundledPython(visionRoot) {
  if (!visionRoot) return null
  const candidates = isWin()
    ? [
        path.join(visionRoot, 'python', 'python.exe'),
        path.join(visionRoot, 'python', 'Scripts', 'python.exe'),
      ]
    : [
        path.join(visionRoot, 'python', 'bin', 'python3'),
        path.join(visionRoot, 'python', 'bin', 'python'),
        path.join(visionRoot, 'python', 'python'),
      ]
  return candidates.find((p) => fs.existsSync(p)) || null
}

function resolveSystemPython() {
  const tries = isWin()
    ? [
        ['py', ['-3', '-c', 'import sys; print(sys.executable)']],
        ['python', ['-c', 'import sys; print(sys.executable)']],
        ['python3', ['-c', 'import sys; print(sys.executable)']],
      ]
    : [
        ['python3', ['-c', 'import sys; print(sys.executable)']],
        ['python', ['-c', 'import sys; print(sys.executable)']],
      ]
  for (const [cmd, args] of tries) {
    const r = spawnSync(cmd, args, { encoding: 'utf8', shell: isWin() })
    if (r.status === 0) {
      const exe = (r.stdout || '').trim().split(/\r?\n/).filter(Boolean).pop()
      if (exe && fs.existsSync(exe)) return exe
    }
  }
  return null
}

function pythonHasModule(pythonExe, moduleName) {
  const r = spawnSync(pythonExe, ['-c', `import ${moduleName}`], {
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
  })
  return r.status === 0
}

function appendLog(file, text) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, text, 'utf8')
  } catch {
    // ignore
  }
}

function runSync(cmd, args, opts = {}) {
  return spawnSync(cmd, args, {
    encoding: 'utf8',
    shell: true,
    windowsHide: true,
    ...opts,
  })
}

function localIPv4s() {
  const nets = os.networkInterfaces()
  const ips = []
  for (const values of Object.values(nets)) {
    for (const net of values || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address)
    }
  }
  return ips
}

function createLanUiServer() {
  if (!config?.lanEnabled) return null
  const renderer = resolveRendererIndex()
  if (!renderer || !fs.existsSync(renderer)) return null
  const rendererDir = path.dirname(renderer)
  const indexHtmlRaw = fs.readFileSync(renderer, 'utf8')

  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
    let pathname = decodeURIComponent(reqUrl.pathname || '/')

    // Proxy /api -> backend local (evita CORS no celular/Tailscale)
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      const reqOrigin = String(req.headers.origin || req.headers.Origin || '*')
      // Preflight do APK (Origin http://localhost) — responde aqui sem ir ao Spring
      if (String(req.method || '').toUpperCase() === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': reqOrigin,
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
          'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400',
          Vary: 'Origin',
        })
        res.end()
        return
      }

      const target = `http://127.0.0.1:${config.apiPort}${req.url || '/api'}`
      const headers = { ...req.headers, host: `127.0.0.1:${config.apiPort}` }
      // Origin remoto (Tailscale/LAN) gera 403 no CORS antigo do JAR; proxy é same-origin.
      delete headers.origin
      delete headers.Origin
      delete headers.referer
      delete headers.Referer
      const proxyReq = http.request(target, { method: req.method, headers }, (proxyRes) => {
        const outHeaders = { ...proxyRes.headers }
        // Evita cabeçalhos CORS duplicados/conflitantes do Spring
        delete outHeaders['access-control-allow-origin']
        delete outHeaders['access-control-allow-credentials']
        delete outHeaders['access-control-allow-methods']
        delete outHeaders['access-control-allow-headers']
        outHeaders['access-control-allow-origin'] = reqOrigin
        outHeaders['access-control-allow-credentials'] = 'true'
        outHeaders['vary'] = 'Origin'
        res.writeHead(proxyRes.statusCode || 502, outHeaders)
        proxyRes.pipe(res)
      })
      proxyReq.on('error', () => {
        res.writeHead(502, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': reqOrigin,
          'Access-Control-Allow-Credentials': 'true',
        })
        res.end(JSON.stringify({ error: 'API local indisponível' }))
      })
      req.pipe(proxyReq)
      return
    }

    if (pathname === '/') pathname = '/index.html'

    const filePath = path.normalize(path.join(rendererDir, pathname))
    const rendererRoot = path.normalize(rendererDir + path.sep)
    if (!filePath.startsWith(rendererRoot)) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory() || pathname === '/index.html') {
      // Usa o mesmo host/porta que o celular abriu (Tailscale ou LAN)
      const hostHeader = String(req.headers.host || '').trim()
      const lanApiBase = hostHeader
        ? `http://${hostHeader}/api`
        : `http://${localIPv4s()[0] || '127.0.0.1'}:${config.lanUiPort}/api`
      const injected = indexHtmlRaw.includes('__SMARTGUARD_API_BASE_URL__')
        ? indexHtmlRaw
        : indexHtmlRaw.replace(
          '</head>',
          `  <script>window.__SMARTGUARD_API_BASE_URL__='${lanApiBase}'</script>\n</head>`
        )
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(injected)
      return
    }

    const ext = path.extname(filePath).toLowerCase()
    const contentTypes = {
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.svg': 'image/svg+xml',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.ico': 'image/x-icon',
      '.woff2': 'font/woff2',
      '.html': 'text/html; charset=utf-8',
      '.txt': 'text/plain; charset=utf-8',
    }
    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'application/octet-stream' })
    fs.createReadStream(filePath).pipe(res)
  })
}

function mediamtxRuntimeDir() {
  return path.join(dataDir(), 'runtime', 'mediamtx')
}

function mediamtxConfigPath() {
  return path.join(dataDir(), 'mediamtx.yml')
}

function mediamtxBinaryPath() {
  if (isWin()) return path.join(mediamtxRuntimeDir(), 'mediamtx.exe')
  return path.join(mediamtxRuntimeDir(), 'mediamtx')
}

function bundledMediaMtxPath() {
  const name = isWin() ? 'mediamtx.exe' : 'mediamtx'
  const candidates = [
    path.join(process.resourcesPath || '', 'runtime', 'mediamtx', name),
    path.join(__dirname, '..', '..', 'windows', 'dist', 'runtime', 'mediamtx', name),
    path.join(__dirname, '..', '..', 'macos', 'dist', 'runtime', 'mediamtx', name),
  ]
  return candidates.find((p) => fs.existsSync(p)) || null
}

function mediamtxDownloadMeta() {
  const version = 'v1.21.4'
  if (isWin()) {
    return {
      version,
      url: `https://github.com/bluenviron/mediamtx/releases/download/${version}/mediamtx_${version}_windows_amd64.zip`,
      archiveName: `mediamtx_${version}_windows_amd64.zip`,
      extractType: 'zip',
    }
  }
  return {
    version,
    url: `https://github.com/bluenviron/mediamtx/releases/download/${version}/mediamtx_${version}_darwin_arm64.tar.gz`,
    archiveName: `mediamtx_${version}_darwin_arm64.tar.gz`,
    extractType: 'targz',
  }
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const transport = url.startsWith('https://') ? https : http
    const req = transport.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume()
        return resolve(downloadFile(res.headers.location, dest))
      }
      if (res.statusCode !== 200) {
        res.resume()
        return reject(new Error(`download HTTP ${res.statusCode}`))
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      const out = fs.createWriteStream(dest)
      res.pipe(out)
      out.on('finish', () => out.close(() => resolve(dest)))
      out.on('error', reject)
    })
    req.on('error', reject)
  })
}

function escapeYamlSingle(str) {
  return String(str ?? '').replace(/'/g, "''")
}

async function ensureMediaMtxBinary(logFile) {
  const bundled = bundledMediaMtxPath()
  const localBin = mediamtxBinaryPath()
  if (bundled) {
    fs.mkdirSync(path.dirname(localBin), { recursive: true })
    fs.copyFileSync(bundled, localBin)
    if (!isWin()) {
      fs.chmodSync(localBin, 0o755)
    }
    appendLog(logFile, `MediaMTX embutido copiado: ${localBin}\n`)
    return localBin
  }
  if (fs.existsSync(localBin)) {
    return localBin
  }

  const meta = mediamtxDownloadMeta()
  const cacheDir = path.join(dataDir(), 'cache')
  const archive = path.join(cacheDir, meta.archiveName)
  const extractDir = path.join(cacheDir, `mediamtx-${meta.version}-extract`)
  fs.mkdirSync(cacheDir, { recursive: true })
  appendLog(logFile, `Baixando MediaMTX ${meta.version}\n`)
  await downloadFile(meta.url, archive)

  rmDirRecursive(extractDir)
  fs.mkdirSync(extractDir, { recursive: true })
  if (meta.extractType === 'zip') {
    runSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -Path '${archive}' -DestinationPath '${extractDir}' -Force`])
  } else {
    runSync('tar', ['-xzf', archive, '-C', extractDir])
  }

  const extractedBin = isWin()
    ? path.join(extractDir, 'mediamtx.exe')
    : path.join(extractDir, 'mediamtx')
  if (!fs.existsSync(extractedBin)) {
    throw new Error('binário do MediaMTX não encontrado após extração')
  }
  fs.mkdirSync(path.dirname(localBin), { recursive: true })
  fs.copyFileSync(extractedBin, localBin)
  if (!isWin()) {
    fs.chmodSync(localBin, 0o755)
  }
  appendLog(logFile, `MediaMTX pronto em ${localBin}\n`)
  return localBin
}

function fetchInternalRemoteConfig(token) {
  const apiBase = (config && config.apiBaseUrl) ? config.apiBaseUrl : 'http://127.0.0.1:8080/api'
  const endpoint = apiBase.replace(/\/api\/?$/, '') + '/api/internal/cameras/remote-config'
  return new Promise((resolve, reject) => {
    const req = http.request(
      endpoint,
      {
        method: 'GET',
        headers: { 'X-Service-Token': token },
        timeout: 8000,
      },
      (res) => {
        let data = ''
        res.on('data', (c) => { data += c })
        res.on('end', () => {
          if (res.statusCode !== 200) {
            return reject(new Error(`remote-config HTTP ${res.statusCode}: ${data}`))
          }
          try {
            resolve(JSON.parse(data))
          } catch (err) {
            reject(err)
          }
        })
      }
    )
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout remote-config')) })
    req.on('error', reject)
    req.end()
  })
}

function writeMediaMtxConfig(remoteConfig) {
  const streamLines = (remoteConfig.streams || []).map((it) => {
    const key = String(it.streamPath || '')
    return [
      `  '${escapeYamlSingle(key)}':`,
      `    source: '${escapeYamlSingle(it.rtspUrl)}'`,
      '    rtspTransport: tcp',
      '    sourceOnDemand: yes',
    ].join('\n')
  })
  const extraHosts = ['127.0.0.1']
  try {
    const ips = localIPv4s()
    for (const ip of ips) {
      if (ip && !extraHosts.includes(ip)) extraHosts.push(ip)
    }
  } catch (_) {
    // ignore
  }
  const yml = [
    'logLevel: warn',
    'api: yes',
    'apiAddress: :9997',
    'rtsp: yes',
    'webrtc: yes',
    'webrtcAddress: :8889',
    'webrtcAllowOrigin: "*"',
    'webrtcLocalUDPAddress: :8189',
    'webrtcIPsFromInterfaces: yes',
    'webrtcAdditionalHosts:',
    ...extraHosts.map((h) => `  - ${h}`),
    'paths:',
    ...(streamLines.length ? streamLines : ["  'placeholder':", '    source: publisher']),
    '',
  ].join('\n')
  const cfgPath = mediamtxConfigPath()
  const previous = fs.existsSync(cfgPath) ? fs.readFileSync(cfgPath, 'utf8') : ''
  fs.writeFileSync(cfgPath, yml, 'utf8')
  return previous !== yml
}

function stopMediaMtxProcess() {
  try {
    if (localMediaMtxProcess && !localMediaMtxProcess.killed) {
      localMediaMtxProcess.kill()
    }
  } catch (_) {
    // ignore
  }
  localMediaMtxProcess = null
  if (isWin()) {
    spawnSync('taskkill', ['/F', '/IM', 'mediamtx.exe'], { encoding: 'utf8', windowsHide: true })
  } else {
    spawnSync('pkill', ['-f', 'mediamtx'], { encoding: 'utf8' })
  }
}

async function ensureMediaMtx() {
  const logs = logsDir()
  const logFile = path.join(logs, 'mediamtx-launcher.log')

  const serviceToken = 'smartguard-vision-dev-token'
  let remoteCfg
  try {
    remoteCfg = await fetchInternalRemoteConfig(serviceToken)
  } catch (err) {
    appendLog(logFile, `remote-config indisponível: ${String(err)}\n`)
    return false
  }
  if (!remoteCfg || !remoteCfg.enabled) {
    appendLog(logFile, 'gateway remoto desabilitado\n')
    return false
  }

  const bin = await ensureMediaMtxBinary(logFile)
  const configChanged = writeMediaMtxConfig(remoteCfg)
  const alreadyUp = await mediaMtxHealthCheck()

  // Se a câmera foi configurada depois, o YAML muda e o MediaMTX precisa reiniciar
  if (alreadyUp && !configChanged) {
    sendSplash('splash-status', 'Gateway remoto já está no ar')
    return true
  }
  if (alreadyUp && configChanged) {
    appendLog(logFile, 'Config MediaMTX mudou — reiniciando para aplicar paths das câmeras\n')
    stopMediaMtxProcess()
    await new Promise((r) => setTimeout(r, 800))
  }

  sendSplash('splash-status', 'Iniciando gateway remoto (MediaMTX)…')
  localMediaMtxProcess = spawn(bin, [mediamtxConfigPath()], {
    cwd: mediamtxRuntimeDir(),
    detached: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  startedMediaMtxByApp = true
  localMediaMtxProcess.stdout.on('data', (buf) => appendLog(logFile, buf.toString()))
  localMediaMtxProcess.stderr.on('data', (buf) => appendLog(logFile, buf.toString()))
  localMediaMtxProcess.on('exit', (code) => {
    appendLog(logFile, `\nMediaMTX exit code=${code}\n`)
    localMediaMtxProcess = null
  })

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500))
    if (await mediaMtxHealthCheck()) return true
  }
  appendLog(logFile, 'MediaMTX não respondeu na 8889\n')
  return false
}

async function ensureVision() {
  const logs = logsDir()
  const logFile = path.join(logs, 'vision-launcher.log')

  if (await visionHealthCheck()) {
    sendSplash('splash-status', 'Vision (câmeras) já está no ar')
    return true
  }

  const visionRoot = resolveVisionRoot()
  if (!visionRoot) {
    sendSplash('splash-status', 'Pacote Vision ausente — RTSP pode falhar')
    appendLog(logFile, 'Vision root não encontrado\n')
    return false
  }

  let visionPython = resolveBundledPython(visionRoot)
  if (visionPython && !pythonHasModule(visionPython, 'uvicorn')) {
    appendLog(logFile, 'Python embutido sem uvicorn — tentando fallback\n')
    visionPython = null
  }

  if (!visionPython) {
    const systemPython = resolveSystemPython()
    if (!systemPython) {
      sendSplash(
        'splash-status',
        'Python do pacote ausente. Reinstale o SmartGuard AI completo.'
      )
      appendLog(logFile, 'Python não encontrado\n')
      return false
    }

    const venvDir = path.join(dataDir(), 'vision-venv')
    visionPython = isWin()
      ? path.join(venvDir, 'Scripts', 'python.exe')
      : path.join(venvDir, 'bin', 'python')
    const marker = path.join(venvDir, '.deps-rtsp-ok')
    const reqFile = path.join(visionRoot, 'requirements-rtsp.txt')

    if (!fs.existsSync(visionPython)) {
      sendSplash('splash-status', 'Preparando ambiente Vision (1ª vez)…')
      appendLog(logFile, `\n==== ${new Date().toISOString()} criando venv ====\n`)
      const created = runSync(systemPython, ['-m', 'venv', venvDir])
      if (created.status !== 0) {
        appendLog(logFile, created.stderr || created.stdout || 'falha venv\n')
        sendSplash('splash-status', 'Não foi possível criar o ambiente Vision')
        return false
      }
    }

    if (!fs.existsSync(marker) && fs.existsSync(reqFile)) {
      sendSplash('splash-status', 'Instalando suporte RTSP (pode demorar alguns minutos)…')
      appendLog(logFile, `\n==== ${new Date().toISOString()} pip install ====\n`)
      const pip = runSync(visionPython, ['-m', 'pip', 'install', '--upgrade', 'pip'], { timeout: 180000 })
      appendLog(logFile, (pip.stdout || '') + (pip.stderr || ''))
      const deps = runSync(visionPython, ['-m', 'pip', 'install', '-r', reqFile], { timeout: 600000 })
      appendLog(logFile, (deps.stdout || '') + (deps.stderr || ''))
      if (deps.status !== 0) {
        sendSplash('splash-status', 'Falha ao instalar dependências Vision — veja o log')
        return false
      }
      fs.writeFileSync(marker, new Date().toISOString(), 'utf8')
    }
  }

  sendSplash('splash-status', 'Iniciando Vision (porta 8090)…')
  appendLog(logFile, `\n==== ${new Date().toISOString()} starting Vision ====\n`)

  const evidenceDir = path.join(dataDir(), 'evidence')
  fs.mkdirSync(evidenceDir, { recursive: true })

  localVisionProcess = spawn(
    visionPython,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8090'],
    {
      cwd: visionRoot,
      env: {
        ...process.env,
        SMARTGUARD_API_URL: 'http://127.0.0.1:8080/api',
        VISION_SERVICE_TOKEN: 'smartguard-vision-dev-token',
        VISION_PUBLIC_BASE_URL: 'http://127.0.0.1:8090',
        DETECTION_ENABLED: 'true',
        // Presença estável gera alerta auxiliar e sobe para a nuvem (Gateway→Nuvem)
        PERSON_ALERT_ENABLED: 'true',
        MIN_ALERT_CONFIDENCE: '0.48',
        LOITERING_SECONDS: '10',
        // Menos calor no Mac/PC, mas sem matar alertas (fila YOLO dedicada)
        DETECTION_EVERY_N_FRAMES: '4',
        YOLO_IMGSZ: '416',
        YOLO_CONFIDENCE: '0.42',
        TORCH_NUM_THREADS: '3',
        OMP_NUM_THREADS: '3',
        MKL_NUM_THREADS: '3',
        ALERT_COOLDOWN_SECONDS: '35',
        EVIDENCE_CLIP_SECONDS: '6',
        EVIDENCE_CLIP_FPS: '5',
        RTSP_OPEN_TIMEOUT_SECONDS: '8',
        EVIDENCE_DIR: evidenceDir,
      },
      detached: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  )
  startedVisionByApp = true

  localVisionProcess.stdout.on('data', (buf) => appendLog(logFile, buf.toString()))
  localVisionProcess.stderr.on('data', (buf) => appendLog(logFile, buf.toString()))
  localVisionProcess.on('exit', (code) => {
    appendLog(logFile, `\nVision exit code=${code}\n`)
    localVisionProcess = null
  })

  for (let i = 0; i < 40; i++) {
    sendSplash('splash-status', `Aguardando Vision… (${i + 1}/40)`)
    await new Promise((r) => setTimeout(r, 1000))
    if (await visionHealthCheck()) {
      sendSplash('splash-status', 'Vision pronto para câmeras RTSP')
      return true
    }
    if (!localVisionProcess) break
  }

  sendSplash('splash-status', `Vision não subiu. Log: ${logFile}`)
  return false
}

function stopStraySmartGuardProcesses() {
  // Evita reusar API/Vision de outra instalação ainda rodando na 8080/8090
  if (isWin()) {
    spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'smartguard-api\\.jar|uvicorn app\\.main' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
      ],
      { windowsHide: true, encoding: 'utf8' }
    )
    return
  }
  spawnSync('pkill', ['-f', 'smartguard-api.jar'], { encoding: 'utf8' })
  spawnSync('pkill', ['-f', 'uvicorn app.main'], { encoding: 'utf8' })
  spawnSync('pkill', ['-f', 'mediamtx'], { encoding: 'utf8' })
}

function rmDirRecursive(target) {
  if (!target || !fs.existsSync(target)) return
  fs.rmSync(target, { recursive: true, force: true })
}

async function ensureLocalStack() {
  config = loadConfig()
  const dir = dataDir()
  const logs = logsDir()
  fs.mkdirSync(dir, { recursive: true })
  fs.mkdirSync(logs, { recursive: true })

  sendSplash('splash-status', 'Preparando instalação isolada deste app…')
  sendSplash('splash-status', `Instância: ${config.instanceId}`)

  // Sempre sobe a API desta pasta/instalação (não herda usuários de outro Setup)
  sendSplash('splash-status', 'Encerrando serviços antigos na porta local…')
  stopStraySmartGuardProcesses()
  await new Promise((r) => setTimeout(r, 800))

  const java = resolveJava()
  if (!java) {
    sendSplash(
      'splash-error',
      'Java embutido não encontrado no pacote. Baixe novamente o instalador completo do SmartGuard AI.'
    )
    return false
  }

  const jar = resolveApiJar()
  if (!jar) {
    sendSplash(
      'splash-error',
      'API não encontrada no pacote. Gere o instalador novamente (package-api).'
    )
    return false
  }

  sendSplash('splash-status', 'Abrindo banco só desta instalação…')
  const logFile = path.join(logs, 'api-launcher.log')
  appendLog(logFile, `\n==== ${new Date().toISOString()} starting API instance=${config.instanceId} data=${dir} ====\n`)
  const remoteViewerBaseUrl = config.remoteViewerBaseUrl && config.remoteViewerBaseUrl.trim().length > 0
    ? config.remoteViewerBaseUrl.trim()
    : 'http://127.0.0.1:8889'

  localApiProcess = spawn(java, [
    '-jar', jar,
    `--server.port=${config.apiPort}`,
    `--server.address=${config.lanEnabled ? '0.0.0.0' : '127.0.0.1'}`,
    `--smartguard.data-dir=${dir}`,
  ], {
    env: {
      ...process.env,
      SPRING_PROFILES_ACTIVE: 'sqlite',
      SMARTGUARD_NETWORK_MODE: config.lanEnabled ? 'server' : 'standalone',
      SMARTGUARD_DATA_DIR: dir,
      SERVER_ADDRESS: config.lanEnabled ? '0.0.0.0' : '127.0.0.1',
      SERVER_PORT: String(config.apiPort),
      VISION_BASE_URL: 'http://127.0.0.1:8090',
      REMOTE_GATEWAY_ENABLED: config.remoteGatewayEnabled ? 'true' : 'false',
      REMOTE_VIEWER_BASE_URL: remoteViewerBaseUrl,
      REMOTE_PATH_PREFIX: config.instanceId,
      SMARTGUARD_GATEWAY_DEVICE_KEY: (config.gatewayDeviceKey || '').trim(),
      CLOUD_GATEWAY_ENABLED: config.cloudGatewayEnabled ? 'true' : 'false',
      CLOUD_API_BASE_URL: (config.cloudApiBaseUrl || '').trim(),
      CLOUD_GATEWAY_HEARTBEAT_MS: '30000',
      CLOUD_GATEWAY_SNAPSHOT_MS: '30000',
      CLOUD_GATEWAY_LIVE_MS: '80',
      CORS_ORIGINS: config.lanEnabled
        ? '*'
        : 'http://localhost:5173,http://127.0.0.1:5173,null,app://smartguard',
      LAN_ALLOW_CIDRS: process.env.LAN_ALLOW_CIDRS || '10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,100.64.0.0/10,127.0.0.1/32',
    },
    detached: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  startedApiByApp = true

  localApiProcess.stdout.on('data', (buf) => appendLog(logFile, buf.toString()))
  localApiProcess.stderr.on('data', (buf) => appendLog(logFile, buf.toString()))
  localApiProcess.on('exit', (code) => {
    appendLog(logFile, `\nAPI exit code=${code}\n`)
    localApiProcess = null
  })

  let apiOk = false
  for (let i = 0; i < 45; i++) {
    sendSplash('splash-status', `Preparando banco e login local… (${i + 1}/45)`)
    await new Promise((r) => setTimeout(r, 1000))
    if (await healthCheck(config.apiBaseUrl)) {
      sendSplash('splash-status', 'Banco desta instalação pronto')
      apiOk = true
      break
    }
    if (!localApiProcess) break
  }

  if (!apiOk) {
    sendSplash(
      'splash-error',
      `A API local não subiu. Veja o log:\n${logFile}`
    )
    return false
  }

  await ensureVision()
  await ensureMediaMtx()
  // Atualiza paths do MediaMTX quando o usuário configura RTSP depois do boot
  if (!global.__smartguardMediaMtxRefresh) {
    global.__smartguardMediaMtxRefresh = setInterval(() => {
      void ensureMediaMtx().catch(() => undefined)
    }, 20000)
  }
  return true
}
function resolveRendererIndex() {
  const built = path.join(__dirname, '..', 'renderer', 'index.html')
  if (fs.existsSync(built)) return built
  return null
}

function openMainWindow() {
  if (config?.lanEnabled && !lanUiServer) {
    lanUiServer = createLanUiServer()
    if (lanUiServer) {
      lanUiServer.listen(config.lanUiPort, '0.0.0.0')
    }
  }
  const lanIps = localIPv4s()
  const preloadData = {
    apiBaseUrl: config.apiBaseUrl,
    mode: 'standalone',
    clientId: config.clientId,
    dataDir: dataDir(),
    visionUrl: 'http://127.0.0.1:8090',
    mediamtxBaseUrl: 'http://127.0.0.1:8889',
    lanEnabled: Boolean(config?.lanEnabled),
    lanUiPort: config?.lanUiPort || 4173,
    lanIps,
    lanUiUrls: lanIps.map((ip) => `http://${ip}:${config?.lanUiPort || 4173}`),
  }

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    show: false,
    title: 'SmartGuard AI',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  })

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('smartguard-config', preloadData)
  })

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    const msg = `Falha ao carregar interface (${code}): ${desc}\n${url}`
    appendLog(path.join(logsDir(), 'ui-launcher.log'), `\n${new Date().toISOString()} ${msg}\n`)
    if (splashWindow && !splashWindow.isDestroyed()) {
      sendSplash('splash-error', msg)
    }
  })

  const renderer = resolveRendererIndex()
  if (renderer) {
    // loadFile + base ./ no build Electron (paths relativos)
    mainWindow.loadFile(renderer, { query: { api: config.apiBaseUrl } })
  } else {
    mainWindow.loadURL(`http://127.0.0.1:5173/?api=${encodeURIComponent(config.apiBaseUrl)}`)
  }

  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close()
    mainWindow.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

async function boot() {
  createSplash()
  const ok = await ensureLocalStack()
  if (!ok) return
  sendSplash('splash-status', 'Abrindo tela de login…')
  openMainWindow()
}

function stopOwnedProcesses() {
  if (config && config.keepApiOnExit) return
  if (lanUiServer) {
    try { lanUiServer.close() } catch { /* ignore */ }
    lanUiServer = null
  }
  if (startedVisionByApp && localVisionProcess && !localVisionProcess.killed) {
    try { localVisionProcess.kill() } catch { /* ignore */ }
  }
  if (startedApiByApp && localApiProcess && !localApiProcess.killed) {
    try { localApiProcess.kill() } catch { /* ignore */ }
  }
  if (startedMediaMtxByApp && localMediaMtxProcess && !localMediaMtxProcess.killed) {
    try { localMediaMtxProcess.kill() } catch { /* ignore */ }
  }
}

ipcMain.on('splash-retry', () => {
  boot()
})

ipcMain.handle('get-config', () => loadConfig())
ipcMain.handle('save-config', (_e, next) => {
  const merged = { ...loadConfig(), ...next, mode: 'standalone' }
  saveConfig(merged)
  config = loadConfig()
  return config
})
ipcMain.handle('get-lan-info', () => {
  const ips = localIPv4s()
  const uiPort = config?.lanUiPort || 4173
  const apiPort = config?.apiPort || 8080
  const preferredIp =
    ips.find((ip) => ip.startsWith('10.')) ||
    ips.find((ip) => ip.startsWith('100.')) ||
    ips.find((ip) => ip.startsWith('192.168.')) ||
    ips[0] ||
    ''
  const hasVpnIp = ips.some((ip) => ip.startsWith('10.') || ip.startsWith('100.'))
  return {
    ips,
    preferredIp,
    hasVpnIp,
    uiPort,
    apiPort,
    uiUrls: ips.map((ip) => `http://${ip}:${uiPort}`),
    apiUrls: ips.map((ip) => `http://${ip}:${apiPort}/api`),
    cloudApiUrl: preferredIp ? `http://${preferredIp}:${apiPort}/api` : '',
    cloudViewerUrl: preferredIp ? `http://${preferredIp}:8889` : '',
  }
})
ipcMain.handle('open-data-dir', async () => {
  const dir = dataDir()
  fs.mkdirSync(dir, { recursive: true })
  await shell.openPath(dir)
})

ipcMain.handle('reset-local-data', async () => {
  stopOwnedProcesses()
  stopStraySmartGuardProcesses()
  await new Promise((r) => setTimeout(r, 500))
  rmDirRecursive(instanceRoot())
  // remove também a pasta legada compartilhada (causa do “pegar usuário de outra instalação”)
  try {
    const legacyDb = path.join(legacyDataDir(), 'seguranca_inteligente.db')
    if (fs.existsSync(legacyDb)) fs.unlinkSync(legacyDb)
  } catch {
    // ignore
  }
  return { ok: true, dataDir: dataDir() }
})

ipcMain.on('toast-dismiss', (_e, payload = {}) => {
  const alertId = payload.alertId != null ? String(payload.alertId) : ''
  const open = Boolean(payload.open)
  closeToastWindow()
  if (open) focusMainWindow(alertId)
})

function pushInAppNotification({ title, body, alertId }) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('in-app-notification', {
      title: String(title || 'ATENÇÃO · SmartGuard'),
      body: String(body || ''),
      alertId: alertId != null ? String(alertId) : '',
    })
  }
}

ipcMain.handle('show-notification', async (_e, payload = {}) => {
  const title = String(payload.title || 'ATENÇÃO · SmartGuard')
  const body = String(payload.body || '')
  const alertId = payload.alertId != null ? String(payload.alertId) : ''

  const styled = showStyledToast({ title, body, alertId })
  pushInAppNotification({ title, body, alertId })

  // Fallback nativo (bandeja) se a janela custom falhar
  if (!styled && Notification.isSupported()) {
    const iconCandidates = [
      path.join(__dirname, '..', 'assets', 'icon.png'),
      path.join(process.resourcesPath || '', 'assets', 'icon.png'),
    ]
    const iconPath = iconCandidates.find((p) => fs.existsSync(p))
    const note = new Notification({
      title,
      body,
      icon: iconPath ? nativeImage.createFromPath(iconPath) : undefined,
      silent: false,
      urgency: 'critical',
    })
    note.on('click', () => focusMainWindow(alertId))
    note.show()
  }

  return { ok: true, styled }
})

let updateStatus = {
  checking: false,
  available: false,
  downloaded: false,
  version: null,
  message: null,
  error: null,
}

function sendUpdateStatus() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-status', updateStatus)
  }
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    updateStatus = { ...updateStatus, message: 'Atualização automática só no app instalado.' }
    return
  }

  let autoUpdater
  try {
    ;({ autoUpdater } = require('electron-updater'))
  } catch (err) {
    updateStatus = {
      ...updateStatus,
      error: err instanceof Error ? err.message : 'electron-updater indisponível',
    }
    return
  }

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    updateStatus = { ...updateStatus, checking: true, error: null, message: 'Procurando atualização…' }
    sendUpdateStatus()
  })
  autoUpdater.on('update-available', (info) => {
    updateStatus = {
      checking: false,
      available: true,
      downloaded: false,
      version: info?.version || null,
      message: `Nova versão ${info?.version || ''} disponível. Baixando…`,
      error: null,
    }
    sendUpdateStatus()
  })
  autoUpdater.on('update-not-available', () => {
    updateStatus = {
      checking: false,
      available: false,
      downloaded: false,
      version: app.getVersion(),
      message: 'Você já está na versão mais recente.',
      error: null,
    }
    sendUpdateStatus()
  })
  autoUpdater.on('error', (err) => {
    updateStatus = {
      ...updateStatus,
      checking: false,
      error: err instanceof Error ? err.message : String(err),
      message: 'Falha ao verificar atualização.',
    }
    sendUpdateStatus()
  })
  autoUpdater.on('update-downloaded', (info) => {
    updateStatus = {
      checking: false,
      available: true,
      downloaded: true,
      version: info?.version || null,
      message: `Versão ${info?.version || ''} pronta. Reinicie para instalar.`,
      error: null,
    }
    sendUpdateStatus()
  })

  ipcMain.handle('check-for-updates', async () => {
    try {
      const result = await autoUpdater.checkForUpdates()
      return { ok: true, version: result?.updateInfo?.version || null, status: updateStatus }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      updateStatus = { ...updateStatus, checking: false, error: message, message: 'Falha ao verificar atualização.' }
      sendUpdateStatus()
      return { ok: false, error: message, status: updateStatus }
    }
  })

  ipcMain.handle('install-update', () => {
    if (!updateStatus.downloaded) return { ok: false, reason: 'not-downloaded' }
    setImmediate(() => autoUpdater.quitAndInstall(false, true))
    return { ok: true }
  })

  ipcMain.handle('get-update-status', () => updateStatus)

  // Checagem inicial (silenciosa) após a UI subir
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {})
  }, 8000)
}

if (gotTheLock) {
  app.on('second-instance', () => {
    focusMainWindow()
  })

  app.whenReady().then(() => {
    // Remove barra File/Edit/View/Window/Help
    Menu.setApplicationMenu(null)
    setupAutoUpdater()
    boot()

    // Hook local de teste (só em desenvolvimento / electron .)
    if (!app.isPackaged) {
      const testHook = http.createServer((req, res) => {
        if (req.method === 'POST' && req.url === '/__test_notify') {
          const title = 'ATENÇÃO · Movimento suspeito'
          const body = 'Se você está vendo isto, a notificação estilizada está OK.\nCâmera: Entrada'
          showStyledToast({ title, body, alertId: 'test' })
          pushInAppNotification({ title, body, alertId: 'test' })
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore()
            mainWindow.show()
          }
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: true }))
          return
        }
        res.writeHead(404)
        res.end()
      })
      testHook.listen(19876, '127.0.0.1')
    }
  })

  app.on('window-all-closed', () => {
    stopOwnedProcesses()
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    stopOwnedProcesses()
  })
}

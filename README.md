# SmartGuard AI

Sistema web de alertas por IA nas câmeras que você já tem — MVP com simulador, câmera do dispositivo, RTSP Intelbras e detecção anônima de pessoas (YOLO).

> O sistema analisa **eventos e comportamentos**. Não há reconhecimento facial nem declaração automática de crime.

## App desktop (recomendado para loja)

**Cada instalação é independente:** banco próprio + logins próprios (sem nuvem).

- **Windows:** `SmartGuard-AI-Setup.exe` — [docs/INSTALACAO_WINDOWS.md](docs/INSTALACAO_WINDOWS.md)
- **macOS Apple Silicon:** `SmartGuard-AI-Mac.dmg` — [docs/INSTALACAO_MAC.md](docs/INSTALACAO_MAC.md)

Releases: https://github.com/g-nat4n/Sistena-de-seguran-a/releases

Backup: [`docs/BACKUP.md`](docs/BACKUP.md)

### Alternativa Docker (dev)

Pasta `local/` com `INSTALAR.bat` (requer Docker Desktop).

## Stack

| Camada | Tecnologias |
|--------|-------------|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lucide, Recharts |
| Backend | Java 21, Spring Boot 4, Spring Security (JWT), JPA, Flyway |
| Banco | PostgreSQL 16 |
| IA | Python FastAPI (RTSP + YOLO/HOG + tracking + simulador) |

## Pré-requisitos

- Node.js 20+
- Java 21+
- Docker Desktop (PostgreSQL)
- (Opcional) Python 3.11+ para o módulo `ai/`

## Subir o banco

```bash
docker compose up -d
```

Credenciais padrão (apenas desenvolvimento local):

- DB: `smartguard`
- User / Password: `smartguard` / `smartguard`
- Porta host: `55432`

## Backend

```bash
cd backend
./mvnw.cmd spring-boot:run
```

API: `http://localhost:8080`

### Contas demo

Senha de todos: `admin123`

| E-mail | Perfil |
|--------|--------|
| admin@smartguard.local | ADMIN |
| gerente@smartguard.local | MANAGER |
| operador@smartguard.local | OPERATOR |

## Frontend

```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:5173`

### Câmera do notebook / celular + detecção de movimento

Na tela **Monitoramento** (e no detalhe de uma câmera) há a opção **Câmera deste dispositivo**:

- Usa `getUserMedia` no navegador (webcam ou câmera do celular)
- **Detecção automática de movimento** (diferença de frames no browser)
- Pode gerar alerta de “movimento detectado” sem identificar quem é a pessoa (evento para revisão humana)
- Também há protótipo OpenCV em `ai/src/detection/webcam_motion_watch.py`

Não faz reconhecimento facial. Não declara crime automaticamente.

No notebook: funciona em `localhost`.  
No celular: abra o app no browser do aparelho; em IP HTTP da rede local o browser pode bloquear a câmera (prefira HTTPS ou túnel).

## Vision Service (RTSP Intelbras)

```bash
cd ai
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8090
```

Guia completo: [`docs/INTELBRAS_RTSP.md`](docs/INTELBRAS_RTSP.md)

Acesso remoto privado (Tailscale + MediaMTX): [`docs/ACESSO_REMOTO_INTELBRAS.md`](docs/ACESSO_REMOTO_INTELBRAS.md)

Acesso local no celular (mesma rede): [`docs/PWA_REDE_LOCAL.md`](docs/PWA_REDE_LOCAL.md)

APK Android: [`docs/APK_ANDROID.md`](docs/APK_ANDROID.md)

Push Android (notificação na bandeja): [`docs/PUSH_ANDROID_FCM.md`](docs/PUSH_ANDROID_FCM.md)

Com o stream iniciado, o Vision Service detecta pessoas de forma **anônima** (YOLO) e envia alertas para o backend (`simulated=false`), sem reconhecimento facial.

## Simulador Python

```bash
cd ai
.venv\Scripts\activate
python src/simulation/event_generator.py --count 2 --camera CAM-ENT-01
```

## Estrutura

```text
frontend/   # React + Vite
backend/    # Spring Boot API
ai/         # Vision Service (RTSP/YOLO) + simulador
docker-compose.yml
```

A pasta `portfolio-pessoal/` guarda o portfólio pessoal que ficava na raiz (`index.html`, `style.css`, `img/`). Não faz parte do produto e pode sair do repositório.

## Fases

1. Estrutura, banco, layout, dashboard
2. Monitoramento, alertas, histórico, CRUD de câmeras
3. Simulador de eventos + ingestão Python + polling
4. Login JWT, perfis, configurações e documentação
5. **Fase A** — RTSP Intelbras (credenciais AES-GCM, test/start/stop, heartbeat)
6. **Fase B** — YOLO anônimo + tracking + snapshots + ingestão real (`simulated=false`)
7. **Fase C** — YOLO-Pose: loitering (muito tempo parado) + mão junto ao corpo (sinal para revisão humana)

## Deploy (Vercel + Render)

Guia: [`docs/DEPLOY.md`](docs/DEPLOY.md)

- Frontend → Vercel  
- API + Postgres + Vision → Render (`render.yaml`) ou VPS (`docker-compose.prod.yml`)

## Segurança

- JWT nas APIs protegidas
- Senhas com BCrypt
- Perfis: ADMIN, MANAGER, OPERATOR
- Não versione `.env` com segredos reais
- Defina `JWT_SECRET` próprio em produção

## Endpoints principais

- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/dashboard/summary`
- `GET /api/alerts` / `PATCH /api/alerts/{id}/status`
- `GET|POST|PUT|DELETE /api/cameras`
- `POST /api/simulation/events` / `ingest` / `events/batch`
- `GET /api/settings/store`

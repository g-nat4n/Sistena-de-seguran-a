# 02 — Arquitetura: como as peças conversam

> Responde aos itens 2, 5, 10 e 11 do briefing. Escrito em 09/12/2026.
> "Motor de IA" aqui significa SmartGuard **ou** Frigate — a arquitetura não depende de qual for escolhido.

---

## 1. Visão geral

```
 CASA / COMÉRCIO DO CLIENTE                        NOSSA NUVEM
 ┌─────────────────────────────┐                  ┌──────────────────────────────────────────────┐
 │ Câmeras IP / DVR / NVR      │                  │                                              │
 │   192.168.1.108  (RTSP 554) │                  │  ① Hub VPN (WireGuard)                       │
 │          │                  │   túnel          │        │                                     │
 │   Roteador da operadora     │   WireGuard      │        ├──► ② Motor de IA (vídeo)            │
 │          │                  │   (sai do        │        │      lê o subfluxo das câmeras      │
 │   ┌──────┴───────┐          │    cliente,      │        │      detecta, tira foto e clipe     │
 │   │   GATEWAY    │══════════════════════════════►       │             │ eventos               │
 │   │ traduz IPs   │          │    sem abrir     │        │             ▼                       │
 │   │ só libera as │          │    porta)        │        │      ③ Ponte de eventos             │
 │   │ câmeras      │          │                  │        │             │                       │
 │   └──────────────┘          │                  │        └──► ④ API central ◄──── ⑤ Painel web │
 └─────────────────────────────┘                  │                 │   │            (admin e    │
                                                  │      ⑥ PostgreSQL   ⑦ Arquivos   cliente)   │
                                                  │                 │      (fotos, clipes)       │
                                                  │                 ▼                            │
                                                  │      ⑧ Notificações: Telegram, push, e-mail  │
                                                  └──────────────────────────────────────────────┘
```

**Regra de ouro:** vídeo só anda entre câmera → gateway → hub → motor de IA. Tudo o que é cadastro, status e evento passa pela API. A API nunca toca em vídeo contínuo.

---

## 2. As peças e a responsabilidade de cada uma

| # | Peça | Faz | Não faz | Tecnologia sugerida |
|---|---|---|---|---|
| — | **Gateway** | Mantém o túnel; traduz a rede do cliente para uma faixa única; libera só as câmeras; procura câmeras na rede; reporta seu estado | Não processa vídeo, não grava | MikroTik (RouterOS 7) ou OpenWrt — ver [03-gateway.md](03-gateway.md) |
| ① | **Hub VPN** | Recebe todos os túneis; roteia do motor de IA até cada gateway; bloqueia gateway falando com gateway | Não guarda dados | WireGuard no Linux |
| ② | **Motor de IA** | Lê o subfluxo; detecta movimento e objetos; aplica zonas e horários; gera evento com foto e clipe | Não sabe quem é o cliente, não manda notificação | Frigate (MIT) ou SmartGuard |
| ③ | **Ponte de eventos** | Escuta os eventos do motor, baixa foto/clipe, envia à API | Não decide regra de negócio | Serviço Python pequeno |
| ④ | **API central** | Cadastro, permissões, regras, eventos, status, cobrança; gera a configuração do motor de IA e do gateway | Não recebe vídeo contínuo | FastAPI (Python) |
| ⑤ | **Painel web** | Área administrativa e área do cliente no mesmo sistema, com permissões | Não acessa o banco diretamente | Next.js (React) |
| ⑥ | **Banco** | Tudo o que é cadastro e histórico | Não guarda fotos e vídeos | PostgreSQL |
| ⑦ | **Arquivos** | Fotos e clipes das ocorrências, com prazo de validade | — | Disco do servidor no piloto; armazenamento de objetos (compatível com S3) depois |
| ⑧ | **Notificações** | Entrega do alerta | — | Telegram Bot API, Web Push, e-mail; WhatsApp só para casos escolhidos |

---

## 3. Plano de endereços (evita o problema "todo mundo é 192.168.1.x")

| Faixa | Uso | Capacidade |
|---|---|---|
| `172.30.0.0/16` | IP de cada gateway dentro do túnel (`172.30.0.1` é o hub) | ~65 mil gateways |
| `10.200.0.0/14` | Rede de câmeras "traduzida": cada cliente ganha um bloco `/24` | 1.024 clientes; ampliar para `10.192.0.0/10` (16 mil) quando precisar |

Exemplo — cliente nº 37:

```
Rede real do cliente:     192.168.1.0/24       (câmera em 192.168.1.108)
Bloco que recebemos:      10.200.37.0/24
O motor de IA pede:       rtsp://10.200.37.108:554/...
O gateway traduz para:    rtsp://192.168.1.108:554/...
```

Escolhemos faixas pouco comuns em redes domésticas. Mesmo assim, **o assistente de instalação precisa conferir** se a rede do cliente não colide com elas — e, se colidir, usar outro bloco.

Se a rede do cliente for maior que um `/24` (raro em casa, comum em empresa), traduzimos só o pedaço onde estão as câmeras.

---

## 4. Os fluxos, um por um

### 4.1 Preparar um gateway (na nossa bancada, antes de enviar)

```
Painel (admin) ──"novo gateway para cliente 37"──► API
API: gera par de chaves WireGuard, reserva 172.30.0.37 e 10.200.37.0/24,
     cadastra o gateway no hub, gera o arquivo de configuração
Técnico: conecta o gateway no notebook, roda 1 comando que aplica a configuração,
         cola a etiqueta com QR code (número de série + link de ajuda)
```

Tempo alvo: **5 minutos por gateway.** Detalhes de automação em [03-gateway.md](03-gateway.md), seção 5.

### 4.2 O cliente liga o gateway

```
Gateway pega IP por DHCP na rede do cliente
Gateway abre o túnel até o hub (porta UDP de saída; não precisa abrir nada no roteador)
Gateway envia à API: "estou vivo, minha rede é 192.168.1.0/24, versão X"
Gateway configura a tradução 10.200.37.0/24 ⇄ 192.168.1.0/24 com a rede que descobriu
API marca o gateway como "online" e avisa no painel
```

**Saber se o gateway está online não exige programa nenhum no gateway:** o WireGuard registra o último "aperto de mão" de cada túnel. Se passou de 3 minutos, está offline. A API consulta isso no hub a cada minuto.

### 4.3 Encontrar as câmeras

```
API pede ao gateway: "procure câmeras"
Gateway: busca ONVIF na rede + verifica portas comuns (554, 80, 8000, 37777)
Gateway devolve lista: IP, endereço físico (MAC) e fabricante provável
Painel (cliente) mostra a lista; o cliente informa usuário e senha do DVR/câmera
API testa os endereços de vídeo conhecidos daquele fabricante, pelo túnel
API mostra uma foto de cada câmera encontrada → o cliente escolhe quais monitorar
```

Endereços de vídeo mais comuns (a manter numa tabela no banco, por fabricante):

| Fabricante | Subfluxo (para a IA) |
|---|---|
| Intelbras / Dahua | `rtsp://USUARIO:SENHA@IP:554/cam/realmonitor?channel=1&subtype=1` |
| Hikvision | `rtsp://USUARIO:SENHA@IP:554/Streaming/Channels/102` |
| Outros (ONVIF) | Perguntar à própria câmera pelo ONVIF (`GetStreamUri`) |

> Recomendar ao cliente criar um **usuário só de visualização** no DVR para nós. Guardamos a senha criptografada, nunca em texto puro.

### 4.4 Configurar o monitoramento

```
Cliente desenha a zona sobre a foto, escolhe horário (ex.: 19h–7h) e tipo de alerta
Painel ──► API: salva no banco
API gera a configuração do motor de IA para aquele servidor de vídeo
API entrega a configuração ao motor de IA e pede para recarregar
Status da câmera no painel: "monitorando"
```

**O banco é a fonte da verdade.** A configuração do motor de IA é sempre *gerada* a partir do banco — ninguém edita à mão. Assim, trocar o Frigate pelo SmartGuard (ou vice-versa) é trocar só o gerador.

### 4.5 Vídeo

```
Motor de IA ──RTSP pelo túnel──► gateway ──► câmera (subfluxo, 5 quadros/s)
```

O motor pede o vídeo; a câmera envia. Nada passa pela API.

### 4.6 Uma ocorrência acontece

```
Motor de IA: pessoa na zona "fundos", câmera 3, cliente 37, às 02:14:07
Motor publica o evento
Ponte de eventos: baixa a foto e o clipe, envia à API
API: confere se está dentro do horário armado; aplica regras anti-repetição
     (ex.: no máximo 1 alerta por câmera a cada 2 minutos)
API: grava a ocorrência no banco, guarda foto e clipe
API ──► Telegram / push: "Pessoa nos fundos — 02:14" + foto
Painel do cliente: a ocorrência aparece no histórico
```

Tempo alvo entre a pessoa aparecer e o celular tocar: **menos de 10 segundos.**

### 4.7 Algo para de funcionar

| O que caiu | Como percebemos | O que acontece |
|---|---|---|
| Gateway (energia ou internet do cliente) | Sem aperto de mão no WireGuard há 3+ min | Status "offline" + aviso ao cliente depois de 10 min (evita aviso em queda rápida) |
| Uma câmera | Motor de IA para de receber quadros | Aviso "câmera X sem imagem" |
| Câmera tampada ou virada | Imagem quase toda igual / escura por muito tempo | Aviso "câmera X pode estar obstruída" (fase 2) |
| Servidor de vídeo | Monitoramento interno nosso | Alerta para nós; cliente vê "monitoramento instável" |

### 4.8 Suporte remoto

Pelo túnel, o painel administrativo pode: ver estado do gateway, repetir a busca de câmeras, testar uma câmera, reiniciar o gateway e atualizar a configuração. O acesso de administração ao gateway fica **só pelo túnel**, nunca pela internet.

### 4.9 Integração com o SmartGuard (código de 09/12/2026)

> Base: o repositório `Sistena-de-seguran-a` do Gustavo, baixado em 09/12/2026 (lido, não executado).
> Abreviação dos caminhos: `backend/…/` = `backend/src/main/java/com/smartguard/`.
> Decisão dos fundadores (09/12/2026): **o SmartGuard só analisa imagens**; nossa API integra o SmartGuard e o painel.

#### O que o código tem hoje, em uma frase por peça

| Peça no código dele | O que é | Papel na nossa arquitetura |
|---|---|---|
| `ai/` — *Vision Service* (Python, FastAPI, porta 8090) | Lê RTSP, detecta pessoas e comportamentos, grava foto e clipe, envia o evento | **É o SmartGuard** — o motor de IA ② |
| `backend/` (Java 21, Spring Boot, PostgreSQL) | Clientes, lojas, câmeras, gateways, alertas, planos, cobranças, Telegram/WhatsApp | Faz o papel da **API central** ④ |
| `cloud/` (React + Vite) | Painel da empresa: clientes, câmeras, gateways, ao vivo, IA, alertas, cobrança, acessos | É o **painel** ⑤ |
| `frontend/`, `desktop/`, `windows/`, `local/` | App da loja que roda **no computador do cliente** | Fora do nosso modelo (não usamos o computador do cliente) |

**Proposta (aguarda o "de acordo"):** usar o `backend/` do Gustavo como a API central, em vez de escrever outra em FastAPI como sugerido na seção 2. Duas APIs fazendo a mesma coisa é trabalho em dobro. O que muda é só a tecnologia (Java em vez de Python); as regras desta seção continuam valendo.

#### Endpoints que já existem e como entram no fluxo

| Endpoint existente | Onde está | Uso no nosso fluxo | Falta |
|---|---|---|---|
| `POST /streams/test` (Vision) | `ai/app/main.py:95` | API testa o endereço RTSP da câmera pelo túnel antes de ativar | Nada no endpoint; o endereço precisa usar o IP traduzido `10.200.N.x` |
| `POST /streams/start` (Vision) | `ai/app/main.py:106` | API manda o SmartGuard começar a analisar uma câmera | Ser chamado **automaticamente** ao cadastrar a câmera no painel |
| `POST /streams/stop` (Vision) | `ai/app/main.py:115` | Pausar câmera, cliente suspenso ou cancelado | Chamar ao suspender assinatura |
| `GET /streams/{id}/snapshot` (Vision) | `ai/app/main.py:78` | Foto na hora (assistente de instalação, desenho de zona) | Hoje só responde a `localhost` (`main.py:52`); liberar para a API com token |
| `GET /internal/vision/cameras/{id}/zones` (API) | `backend/…/controllers/InternalVisionConfigController.java:38` | SmartGuard **busca** as zonas no banco (cache e cópia em disco: `ai/app/detection/backend_config.py:26`) | Bom: já segue "o banco é a fonte da verdade" |
| `GET /internal/vision/rules` (API) | `InternalVisionConfigController.java:47` | SmartGuard busca quais comportamentos estão ligados | As regras são **globais**, não por cliente nem por câmera |
| `POST /internal/cameras/{id}/heartbeat` (API) | `backend/…/controllers/InternalStreamController.java:36`; enviado por `ai/app/rtsp/stream_manager.py:278` | Estado do vídeo: `RECONNECTING`, `ERROR`, `STOPPED` → "câmera sem imagem" | Aviso ao cliente quando passar de X minutos |
| `POST /internal/cameras/{id}/rtsp-url` (API) | `InternalStreamController.java:47` | SmartGuard pede o endereço com senha, decifrado na hora | Bom: a senha fica cifrada no banco |
| `POST /internal/detections/ingest` (API) | `backend/…/controllers/InternalDetectionController.java:32` → `services/SimulationService.java:56` | Evento do SmartGuard vira ocorrência | Horário armado e anti-repetição por câmera |
| `POST /api/company/cameras` (API) | `backend/…/controllers/CompanyController.java:125` → `services/CompanyOpsService.java:93` | Cadastro de câmera no painel | Não grava RTSP nem chama o SmartGuard (o fluxo RTSP existe só no app da loja: `CameraController.java:66` e `:96`) |
| `POST /api/company/gateways` e `POST /api/gateway/heartbeat` | `CompanyController.java:112`; `controllers/GatewayDeviceController.java:23` → `CompanyOpsService.java:358` | Cadastro do gateway e sinal de vida por `deviceKey` | Túnel WireGuard, IP do túnel, bloco `/24` e detecção de offline |
| `GET /api/company/gateways/{id}/live` | `CompanyController.java:233` → `CompanyOpsService.java:373` | Ao vivo | Hoje devolve um link HLS **publicado pelo gateway**; ver passo (d) |
| `PUT /api/company/customers/{id}/notify` | `CompanyController.java:217` | Telegram e WhatsApp por cliente | Ver passo (b) |

O evento que o SmartGuard envia (`ai/app/detection/event_engine.py:273`):

```json
{
  "cameraIdentifier": "CAM-ENT-01",
  "alertType": "UNUSUAL_DWELL",
  "priority": "HIGH",
  "description": "…",
  "confidence": 0.82,
  "simulated": false,
  "evidenceUrl": "http://…:8090/evidence/…jpg",
  "evidenceClipUrl": "http://…:8090/evidence/…mp4"
}
```

Autenticação entre os dois: cabeçalho `X-Service-Token` (`ai/app/security.py`). O valor padrão está escrito no código (`ai/app/config.py:8`); em produção, tem de vir do `.env`.

#### (a) Cadastrar câmera no painel → API → SmartGuard

```
Painel: cliente escolhe a câmera encontrada pelo gateway e informa usuário/senha
API: grava a câmera com host 10.200.N.x (IP traduzido), caminho do subfluxo
     pela tabela de fabricantes, senha cifrada
API ──POST /streams/test──► SmartGuard   (deu imagem?)
API ──POST /streams/start─► SmartGuard   (cameraId, cameraIdentifier, rtspUrl)
SmartGuard ──GET zones / rules──► API    (busca a configuração no banco)
```

- **Já existe:** test/start/stop no SmartGuard; senha cifrada e montagem do endereço (`services/CameraRtspService.java:115`, `services/vision/VisionServiceClient.java:43`).
- **Falta:** o cadastro do painel (`CompanyOpsService.java:93`) disparar esse fluxo sozinho; host `10.200.N.x`; caminho do subfluxo por fabricante; **escolher o servidor** do SmartGuard (hoje é uma URL só: `smartguard.vision.base-url`); ao reiniciar, o SmartGuard retomar sozinho as câmeras que lhe cabem.
- **Quem faz:** API (Gustavo, no `backend/`); geração do endereço a partir do banco (nós, junto com o gateway).

#### (b) Evento do SmartGuard → API → ocorrência + Telegram/WhatsApp

```
SmartGuard ──POST /internal/detections/ingest──► API
API: acha a câmera pelo cameraIdentifier → confere horário armado e anti-repetição
     → grava a ocorrência → notifica os canais do cliente dono da câmera
```

- **Já existe:** gravação do alerta e notificação (`services/SimulationService.java:149` → `services/AlertNotifyService.java:43`); Telegram e WhatsApp por cliente (`AlertNotifyService.java:86` e `:94`); WhatsApp pela API oficial da Meta (`services/WhatsAppNotifyService.java:49`). Anti-repetição de 60 s **dentro** do SmartGuard (`ALERT_COOLDOWN_SECONDS`).
- **Falta:**
  - **Isolamento:** o push Android vai para **todos** os aparelhos cadastrados (`AlertNotifyService.java:52`, `sendToAll`), e o Telegram "geral" (`:59`) também não filtra por cliente. Num sistema com vários clientes, isso vaza o alerta de um cliente para outro. Corrigir antes do piloto.
  - Horário armado por câmera: hoje há só o horário de funcionamento da loja (`entities/Store.java:42`).
  - Foto e clipe servidos **sem senha** pelo SmartGuard (`/evidence`, `ai/app/main.py:39`). A API deve copiar os arquivos para o nosso armazenamento e entregar links temporários (seção 5).
- **Quem faz:** API (Gustavo). O custo do WhatsApp por mensagem ainda está pendente (`pendencias.md`).

#### (c) Online / offline

| O quê | Sinal | Já existe | Falta |
|---|---|---|---|
| Câmera | Heartbeat do SmartGuard a cada 5 s (`stream_manager.py:278`) | Sim | Regra "sem imagem há 3 min → aviso" |
| Gateway | Último aperto de mão do WireGuard no hub (seção 4.2) | Não; o código usa heartbeat HTTP por `deviceKey`, que marca `ONLINE` | Ler o handshake do hub a cada minuto. **Nada marca o gateway como `OFFLINE`**: não há rotina agendada no `backend/` |
| Servidor do SmartGuard | `GET /health` (`main.py:61`) | Sim | A API consultar e avisar a equipe |

**Quem faz:** leitura do handshake no hub (nós, com o gateway); rotina de status na API (Gustavo).

#### (d) Ao vivo, sem o vídeo passar pela API

O código atual supõe que **o gateway publica** HLS ou foto (`GatewayDeviceController` recebe `hlsUrl` e `snapshotUrl`), como na versão "PC da loja + MediaMTX + Tailscale" (`docs/ACESSO_REMOTO_INTELBRAS.md` dele). Um MikroTik não roda MediaMTX, e o nosso modelo não usa computador no cliente. Proposta:

```
Navegador ──pede "ao vivo cam 12"──► API
API: confere permissão, grava auditoria "video.ver", devolve link com validade de minutos
Navegador ──WebRTC/HLS──► servidor de mídia na NOSSA nuvem (MediaMTX ou go2rtc)
Servidor de mídia ──RTSP subfluxo pelo túnel──► 10.200.N.x ──► câmera
```

- Só abre o vídeo enquanto alguém está assistindo; usa o **subfluxo** (barato em banda). Alta resolução, só sob pedido, e conta como consumo do plano.
- **Já existe:** página `cloud/src/pages/LivePage.tsx`, auditoria (`services/AuditService.java`).
- **Falta:** servidor de mídia na nuvem; link temporário assinado; trocar o player (hoje mostra só o link HLS); medir a banda no teste 4.10 do laboratório.
- **Quem faz:** nós (infra do servidor de mídia); API e tela (Gustavo).

#### (e) Funções da IA geradas a partir do banco

- **Já existe e está certo:** o SmartGuard **busca** zonas e regras na API (`backend_config.py:26` e `:56`) com cache, e guarda uma cópia em disco para quando a API cair. É exatamente o "banco é a fonte da verdade".
- **Falta:** regras **por câmera** (hoje `GET /internal/vision/rules` devolve as mesmas para todos — `InternalVisionConfigController.java:47`); editor de zonas no `cloud/` (existe só no app da loja: `frontend/src/components/cameras/ZoneEditorPanel.tsx`); horário armado; versão da configuração, para o painel mostrar "aplicado".
- **Quem faz:** API e telas (Gustavo); formato das zonas igual ao `zonas.pontos` de `prototipo/banco/schema.sql` (coordenadas de 0 a 1).

> **Licença:** o SmartGuard usa `ultralytics` (YOLOv8, AGPL-3.0) em `ai/requirements.txt` e `ai/app/detection/person_detector.py:43`. Para vender como serviço, ou se compra a licença Enterprise ou se troca o modelo — ver [06](06-riscos-licencas-e-juridico.md).

---

## 5. Segurança

**No gateway**
- Senha de administrador única por aparelho, guardada no nosso banco (criptografada). Nunca a senha padrão de fábrica.
- Administração só pelo túnel. Nada exposto para a internet.
- A VPN só alcança os IPs e portas das câmeras daquele cliente (554 e a porta de foto). O resto da rede da casa fica inacessível para nós — isso é argumento de venda e de LGPD.

**No hub**
- Gateways não conversam entre si (bloqueio de encaminhamento entre túneis).
- Cada gateway só pode usar o próprio IP de túnel e o próprio bloco de câmeras.

**Na API e no painel**
- Toda tabela tem o identificador do cliente; toda consulta filtra por ele. Uma camada a mais: *Row Level Security* do PostgreSQL.
- Login com senha forte; segundo fator para administradores.
- HTTPS em tudo (Let's Encrypt).
- Senhas de câmeras criptografadas com chave que fica fora do banco.
- Registro de quem fez o quê (tabela de auditoria) — também exigência prática da LGPD.

**Fotos e clipes**
- Links temporários (expiram em minutos), nunca públicos.
- Prazo de guarda definido em contrato (sugestão: 30 dias) e apagamento automático.

---

## 6. Estabilidade

- Todos os serviços em Docker com reinício automático.
- Backup diário do banco **fora** do servidor, com teste de restauração uma vez por mês.
- Monitoramento do próprio servidor (CPU, memória, disco, câmeras sem imagem) com alerta para nós.
- Atualização de gateway em lotes: 1 aparelho, depois 10%, depois todos. Nunca todos de uma vez.

---

## 7. Como cresce

1. **Até ~20 câmeras:** tudo em um servidor.
2. **Primeira separação:** o motor de IA vai para servidores próprios. Cada cliente fica "preso" a um servidor de vídeo (a API sabe qual). Os servidores de vídeo alcançam os gateways através do hub.
3. **Depois:** banco com réplica e backup contínuo; arquivos em armazenamento de objetos; um segundo hub para não ter ponto único de falha.
4. **Escala grande:** servidores de vídeo com GPU, ou processamento no próprio cliente (mini PC) para quem tem muitas câmeras — comparação em [04-ia-e-processamento.md](04-ia-e-processamento.md).

O que **não** muda em nenhuma fase: o gateway, o plano de endereços, a API como dona dos dados e a regra de que vídeo não passa pela API.

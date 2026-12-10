# 04 — Inteligência artificial e processamento

> Responde aos itens 7, 17 (parte de IA), 18 e 21 do briefing. Escrito em 09/12/2026.
> Marcas de confiança: **[confirmado]**, **[anúncio]**, **[estimativa]**, **[hipótese]**.

---

## 1. SmartGuard: o que o código mostra (09/12/2026)

O SmartGuard é **o projeto do Gustavo** (sócio), no repositório https://github.com/g-nat4n/Sistena-de-seguran-a. Lemos o código pelo zip baixado em 09/12/2026, sem rodar nada. Tudo abaixo é **[confirmado — código]**, salvo marcação diferente. Os caminhos citados são relativos à raiz do repositório.

### 1.1 Em uma frase

É um sistema completo, maior do que o briefing descrevia: **painel web + API Java + serviço de visão em Python + app desktop (Windows/Mac) + app Android**. Nasceu como **instalação por loja, no computador do cliente** (banco SQLite local) e está virando nuvem multi-cliente (pasta `cloud/` e migrações V14–V16). Ou seja: **não é "só a análise de imagens"**. Ele já tem painel, cadastro, planos, mensalidades, alertas e gateways, e isso se sobrepõe ao que planejamos construir.

### 1.2 Peças

| Peça | Tecnologia | Onde |
|---|---|---|
| API | Java 21, Spring Boot 4, Spring Security (JWT), JPA, Flyway | `backend/` |
| Banco | **SQLite por padrão**; PostgreSQL no perfil `postgres` | `backend/src/main/resources/application.yml` |
| Serviço de visão | Python, FastAPI, OpenCV, Ultralytics YOLO | `ai/app/` |
| Painel da loja | React, Vite, Tailwind, Recharts | `frontend/` |
| Portal da operadora (multi-cliente) | React, Vite, Tailwind | `cloud/` |
| App desktop | Electron (instalador Windows e Mac) | `desktop/`, `windows/`, `macos/` |
| App Android | Capacitor + push FCM | `frontend/android/` |
| Acesso remoto | Tailscale + MediaMTX (WebRTC) | `docs/ACESSO_REMOTO_INTELBRAS.md` |

### 1.3 Como a análise funciona

- **Leitura da câmera:** OpenCV abre o RTSP via FFmpeg, com **uma thread por câmera** (`ai/app/rtsp/stream_manager.py:175`, `ai/app/rtsp/connection.py:85`). Reconecta sozinho com espera crescente até 20 s.
- **Qual fluxo:** a documentação e o modelo de câmera usam o **fluxo principal** (`subtype=0`) como padrão; o subfluxo aparece só como "dica se falhar" (`docs/INTELBRAS_RTSP.md:26-31`, `backend/.../entities/Camera.java:63`). Para nós, isso precisa virar **subfluxo por padrão**.
- **Detecção:** YOLO da Ultralytics, modelo `yolov8n.pt`, só a classe "pessoa" (`ai/app/detection/person_detector.py:36-73`). Se o YOLO não estiver instalado, cai para o detector **HOG do OpenCV** (mais fraco). Para os comportamentos usa ainda `yolov8n-pose.pt` (`ai/.env.example`).
- **Quanto processa:** **decodifica todos os quadros** e roda a IA **1 a cada 4 quadros** (`DETECTION_EVERY_N_FRAMES=4`). **Não há detecção de movimento antes da IA** no caminho RTSP; ela existe só num protótipo (`ai/src/detection/motion_detector.py`) e no navegador. É a técnica que mais economiza processamento (seção 4), e falta.
- **Rastreamento:** rastreador por centroide (`ai/app/detection/centroid_tracker.py`).
- **Zonas:** sim, com editor no painel (`ai/app/detection/zone_geometry.py`, `frontend/src/components/cameras/ZoneEditorPanel.tsx`).
- **Comportamentos:** 14 tipos de alerta (`backend/.../entities/enums/AlertType.java`): passagem, entrada em área restrita, permanência longa (*loitering*), movimento fora do horário, cruzamento de linha, objeto abandonado, grupo parado, movimento rápido, agachar, "possível ocultação de mercadoria" (por pose), entre outros. O código diz, corretamente, que **não declara furto** e que tudo é para revisão humana (`ai/app/detection/behavior_analyzer.py:3`).
- **Evidências:** foto JPG + clipe MP4 de 8 s a 6 q/s, guardados em disco local (`ai/app/config.py:56-57`, `ai/app/detection/evidence_store.py`).
- **Cadastro automático:** a API manda o serviço de visão **iniciar e parar cada câmera por chamada HTTP** (`/streams/start`, `/streams/stop`), **sem reiniciar nada**. É uma vantagem real sobre o Frigate.
- **Notificações:** Telegram (Bot API), WhatsApp (Meta Cloud API), e-mail, push Android (FCM) e aviso no desktop (`backend/.../services/TelegramNotifyService.java:87`, `WhatsAppNotifyService.java:49`, `FcmPushService.java`).
- **"Treinamento":** o painel aceita enviar amostras, mas **não encontramos código que treine modelo**: as amostras só são guardadas.
- **Capacidade:** **não há nenhum número medido** de câmeras por máquina no repositório. Continua valendo o teste de bancada (`laboratorio/`).

### 1.4 SmartGuard × Frigate, item a item

| Item | SmartGuard (código de 09/12/2026) | Frigate |
|---|---|---|
| Licença do código | **Sem arquivo de licença** = todos os direitos do autor. Precisa de acordo escrito de cessão para a empresa | MIT |
| Modelo de IA | YOLOv8n da Ultralytics, **AGPL-3.0** ❌ (ver seção 3) | Vários; dá para escolher modelo de licença permissiva |
| RTSP | ✅ (OpenCV/FFmpeg, uma thread por câmera) | ✅ (FFmpeg + go2rtc) |
| Filtro de movimento antes da IA | ❌ no caminho RTSP | ✅ |
| Decodificação por hardware | ❌ (OpenCV padrão) | ✅ (Intel, NVIDIA etc.) |
| Pessoa / veículo / animal | Só pessoa | ✅ os três |
| Zonas | ✅ | ✅ |
| Horário armado | ✅ (tipo "movimento fora do horário") | Por automação externa |
| Comportamentos (permanência, linha, objeto abandonado, pose) | ✅ vários, para revisão humana | Parcial (permanência e zonas); sem pose |
| Foto e clipe | ✅ | ✅ |
| Adicionar câmera sem reiniciar | ✅ por API | ⚠️ historicamente pede reinício (conferir na versão atual) |
| Vários clientes | ⚠️ Em construção: tabelas de cliente, gateway, plano, assinatura e fatura; isolamento só no código da API, **sem Row Level Security** | ❌ (feito para uma casa) |
| Telegram / WhatsApp / push | ✅ / ✅ / ✅ | Via integrações externas |
| Painel, planos, mensalidades | ✅ (início) | ❌ |
| Gateway | Só um "batimento" HTTP com chave do aparelho (`/api/gateway/heartbeat`); **nunca marca offline sozinho**; acesso remoto por Tailscale | ❌ (não é o papel dele) |
| Capacidade medida | Nenhuma | Referências públicas, não nossas |
| Maturidade | Projeto novo, 1 autor; no backend, só 1 teste automatizado (o de inicialização) | Anos de uso, comunidade grande |

### 1.5 O que isso muda para nós

1. **O SmartGuard é aproveitável, mas não como está.** O que ele tem de melhor e que o Frigate não tem: comportamentos, cadastro por API sem reinício, notificações prontas e um painel já começado.
2. **Bloqueio de licença:** enquanto usar o YOLO da Ultralytics, **não pode ir para um SaaS pago** sem licença Enterprise ou sem abrir todo o código. A troca recomendada é **manter o `person_detector.py` com a mesma interface e trocar o modelo** por um Apache 2.0 (RF-DETR Nano, D-FINE ou YOLOX) rodando em ONNX Runtime ou OpenVINO. A pose (`yolov8n-pose`) também é Ultralytics: os comportamentos por pose ficam desligados até termos um substituto de licença permissiva **[hipótese: há opções Apache 2.0 de pose, a conferir uma a uma]**.
3. **Custo de processamento:** sem filtro de movimento, no fluxo principal e decodificando tudo, o custo por câmera tende a ser **bem maior** que o do Frigate. **[hipótese — medir no laboratório rodando os dois sobre as mesmas câmeras]**
4. **Arquitetura:** ele foi feito para rodar **no computador da loja**, o que contraria o requisito do briefing (*não usar o computador do cliente*). O caminho de nuvem (`cloud/`) é o que serve para nós. As divergências com o [02-arquitetura.md](02-arquitetura.md) estão listadas em [pendencias.md](pendencias.md).
5. **Decisão proposta:** usar o **Frigate como referência de medição** e o **SmartGuard como base do produto**, **depois** de trocar o modelo, ligar o subfluxo, pôr filtro de movimento e corrigir os pontos de segurança de [06](06-riscos-licencas-e-juridico.md), seção 4.1. O teste de bancada roda os dois lado a lado.

---

## 2. Frigate: base de comparação e plano B

O **Frigate** é um gravador com IA de código aberto, muito usado, com licença **MIT** — uso comercial permitido mantendo o aviso de copyright **[confirmado — README oficial]**. O nome e o logo "Frigate" são marca registrada e **não** estão cobertos pela MIT: não podemos usar o nome no nosso produto.

### O que ele já faz do que o briefing pede

| Pedido do briefing | Frigate |
|---|---|
| Receber transmissões das câmeras | ✅ RTSP |
| Processar só quando há movimento | ✅ (detecção de movimento antes da IA) |
| Identificar pessoas, veículos e animais | ✅ |
| Zonas e máscaras por câmera | ✅ |
| Foto e clipe da ocorrência | ✅ |
| Enviar eventos para outro sistema | ✅ MQTT e API HTTP |
| Configuração por câmera | ✅ arquivo YAML |
| Cadastro automático de câmeras | ⚠️ Possível gerando o YAML pela nossa API; historicamente mudanças pedem reinício da instância — **conferir na versão atual** |
| Vários clientes no mesmo servidor | ⚠️ Foi feito para uma casa. Dá para usar com nomes de câmera prefixados por cliente (`c037_fundos`), mas o isolamento é nosso |
| Comportamentos complexos (furto, "saiu sem comprar") | ❌ Não faz — e ninguém faz bem (ver [01-analise-critica.md](01-analise-critica.md), seção 2.4) |

### Como usaríamos

- **Uma instância por "lote" de 10–20 câmeras**, de vários clientes, num servidor de vídeo. Lote pequeno = um reinício derruba poucas câmeras por pouco tempo.
- **A API gera o YAML** a partir do banco e aplica em janelas (ex.: a cada 5 minutos, se houver mudança), nunca a cada clique.
- **Ponte de eventos** escuta o MQTT, baixa foto/clipe pela API HTTP do Frigate e envia à nossa API.
- Gravação: **reter só o que estiver em volta de alertas**, sempre do subfluxo.

### Licenças que vêm junto

| Componente | Licença | Uso comercial |
|---|---|---|
| Frigate (código) | MIT **[confirmado]** | ✅ Manter aviso |
| go2rtc (vem dentro do Frigate) | MIT **[confirmado]** | ✅ |
| Modelos que acompanham o Frigate | variam por modelo | conferir um a um |
| Frigate+ (modelos treinados pagos) | termos próprios | ler os termos antes |

---

## 3. Modelos de detecção e licenças

| Modelo | Licença | Num SaaS pago | Observação |
|---|---|---|---|
| **YOLOv5, YOLOv8, YOLO11, YOLO26 (Ultralytics)** | AGPL-3.0 | ❌ Só com licença Enterprise paga ou abrindo **todo** o nosso código | **[confirmado — ultralytics.com/license]**. A própria Ultralytics diz que até uso interno pede escolha entre abrir ou licenciar. **O SmartGuard usa hoje `yolov8n.pt` e `yolov8n-pose.pt` (seção 1)** |
| **D-FINE** | Apache 2.0 | ✅ | **[confirmado em comparativo; conferir no repositório]** |
| **RF-DETR** (Nano a Large) | Apache 2.0 | ✅ | Tamanhos XL/2XL têm licença própria da Roboflow; fontes divergem sobre os menores — **conferir a tabela do repositório** |
| **YOLOX** | Apache 2.0 | ✅ | **[a confirmar no repositório — não verificado nesta pesquisa]** |
| MobileNet-SSD | Apache 2.0 | ✅ | Leve, roda bem em CPU; menos preciso **[a confirmar]** |
| YOLO-NAS | pesos com licença restritiva | ❌ evitar | **[a confirmar]** |

**Regra prática:** cada modelo que entrar no sistema ganha uma linha nesta tabela com o link do arquivo de licença e a data em que conferimos.

---

## 4. Como reduzir o custo de processamento (item 21)

Em ordem de impacto, do maior para o menor **[estimativas qualitativas — o teste de bancada mede o efeito real]**:

| Técnica | Efeito no custo | Efeito na qualidade |
|---|---|---|
| **Analisar o subfluxo** (640×360 ou 704×480) em vez do principal | Muito grande — decodificar 1080p custa várias vezes mais | Pequeno para pessoas perto; perde gente muito longe |
| **Detecção de movimento antes da IA** | Muito grande em câmeras paradas (noite de comércio fechado) | Nenhum, se bem ajustada |
| **5 quadros por segundo configurados na câmera** (não só no servidor) | Grande — o servidor decodifica tudo o que chega | Nenhum para invasão; 2–3 q/s ainda servem |
| **Subfluxo em H.264**, não H.265 | Médio — H.265 é mais pesado para decodificar em CPU | Nenhum |
| **Máscaras** em árvores, rua, TV, céu | Médio — menos movimento inútil | Melhora (menos alarme falso) |
| **Modelo pequeno + segunda verificação** com modelo maior só quando o pequeno dispara | Médio | Melhora |
| **Modelo otimizado** (OpenVINO, INT8) | Médio | Pequena perda, medir |
| **Decodificação por hardware** (Intel Quick Sync, NVIDIA NVDEC) | Muito grande — um teste mostrou ~1,7% de núcleo por câmera com GPU contra ~12% na CPU **[blog técnico]** | Nenhum. Mas VPS comum não tem |
| **Modo foto** para câmeras de baixa prioridade: pedir uma foto JPEG a cada 1–2 s em vez de vídeo | Grande em banda e CPU | Perde movimentos rápidos; serve para "tem alguém no pátio?" |
| **Usar a detecção da própria câmera como gatilho** (câmeras com IA embutida avisam por ONVIF) e só então abrir o vídeo | Enorme | Depende da câmera; pesquisa da fase 2 |

**Atenção a uma armadilha:** "só monitorar no horário armado" economiza **apenas se os horários dos clientes não coincidirem**. Como quase todo mundo arma à noite, o servidor precisa aguentar o pico noturno do mesmo jeito. Não conte essa economia no custo do servidor.

---

## 5. CPU ou GPU? (item 18)

Premissas desta comparação **[hipótese]**: subfluxo de 5 q/s; cenário médio de **0,25 vCPU por câmera** em servidor sem decodificação por hardware (otimista 0,15; pessimista 0,5); 1 vCPU reservado para o sistema. Câmbio usado: US$ 1 = R$ 5,50 e € 1 = R$ 6,20 **[estimativa]**.

| Estrutura | Preço/mês | Câmeras que cabem (pessimista / médio / otimista) | Custo por câmera (médio) |
|---|---:|---|---:|
| VPS brasileiro 4 vCPU / 8 GB | R$ 77–100 **[anúncio]** | 6 / 12 / 20 | R$ 6,50–8,50 |
| VPS internacional 6 vCPU / 12 GB (CPU compartilhada) | ~US$ 9 ≈ R$ 50 **[anúncio]** | 10 / 20 / 33 | ~R$ 2,50 — **se** a CPU entregar o que promete (medir) |
| Servidor dedicado com GPU (RTX 4000 SFF Ada, ex.: Hetzner GEX44) | € 184 ≈ R$ 1.140 **[confirmado — preço de tabela]** | 80 / 150 / 250 **[hipótese]** | ~R$ 7,60 |
| PC próprio usado com Intel Quick Sync (i5 8ª geração ou mais novo), no nosso escritório | R$ 1.000–1.800 de compra + ~R$ 35 de energia **[estimativa]** | 15 / 25 / 40 **[hipótese]** | ~R$ 3–4 (com o PC pago em 24 meses) |
| Mini PC Intel N100 **no cliente** | R$ 900–1.400 de compra **[estimativa — não pesquisado]** | 6–8 câmeras **[blogs, sem teste documentado]** | ≈ R$ 0 de nuvem; equipamento no cliente |

### Leitura

- **Até ~100 câmeras, CPU ganha.** A GPU só compensa quando estiver cheia; vazia, ela custa o mesmo.
- **A partir de ~150–200 câmeras, GPU passa a ser competitiva**, principalmente porque decodifica vídeo em hardware.
- **Servidor no exterior:** o vídeo atravessa o oceano. Testar a estabilidade do RTSP com atraso de 150–250 ms antes de escolher Europa ou EUA.
- **Banda é limite real:** com 0,4 Mbps por câmera, 500 câmeras são 200 Mbps constantes — e há VPS que limitam a porta a 200 Mbit/s **[anúncio]**.
- **PC próprio é o mais barato para começar,** mas depende da energia e da internet do escritório. Com nobreak e o hub VPN num VPS, é uma ótima ponte entre o piloto e os primeiros 50 clientes.
- **Processar no cliente** (mini PC) faz sentido para comércio ou condomínio com 8 ou mais câmeras: corta banda e servidor, e o equipamento se paga com a mensalidade maior.

---

## 6. Precisão e alarmes falsos: como medir

Sem medir, "a IA é boa" não quer dizer nada. No piloto, para cada câmera:

- **Invasões encenadas:** à noite, alguém passa pela zona 20 vezes, de jeitos diferentes (andando, correndo, agachado, de capuz). Meta: **19 de 20 detectadas.**
- **Diário de alarmes falsos:** cada alerta é marcado no painel como "verdadeiro" ou "falso" pelo cliente (um botão). Meta: **no máximo 1 falso por câmera por semana.**
- **Tempo até o alerta:** do momento em que a pessoa entra na zona até o celular tocar. Meta: **menos de 10 segundos.**

O botão "verdadeiro/falso" também gera, com o tempo, imagens reais para ajustar o sistema — desde que o contrato e a política de privacidade autorizem esse uso (ver [06-riscos-licencas-e-juridico.md](06-riscos-licencas-e-juridico.md)).

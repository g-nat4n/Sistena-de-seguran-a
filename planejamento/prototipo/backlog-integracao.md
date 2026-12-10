# Backlog de integração: SmartGuard → nosso produto

> Tarefas para o repositório do Gustavo ([g-nat4n/Sistena-de-seguran-a](https://github.com/g-nat4n/Sistena-de-seguran-a)), em ordem de prioridade.
> Base: código baixado em zip em 09/12/2026. Ele foi **lido, não executado**. Cada tarefa está pronta para colar como *issue* do GitHub.
> Caminhos relativos à raiz do repositório dele. Abreviação: `backend/…/` = `backend/src/main/java/com/smartguard/`.

## Contexto

O código do Gustavo já é quase o sistema inteiro:

- `ai/` é o **SmartGuard**, o motor de IA.
- `backend/` (Spring Boot) faz o papel da **API central**.
- `cloud/` é o **painel**.

A decisão dos fundadores (09/12/2026) é que o SmartGuard só analise imagens. A API faz a ponte com o painel, sem cadastro duplicado e sem computador no cliente.

Este backlog transforma em trabalho concreto o que está nos documentos:

- a auditoria em [docs/04](../docs/04-ia-e-processamento.md) (seção 1) e [docs/06](../docs/06-riscos-licencas-e-juridico.md) (seções 4.1 e 4.2);
- o mapa de integração em [docs/02](../docs/02-arquitetura.md) (seção 4.9);
- as telas da [maquete do painel](painel-maquete/index.html).

**Ordem:** o grupo 1 vem antes de qualquer cliente real, inclusive no piloto. O grupo 2 vem antes de cobrar de alguém. Os grupos 3 e 4 andam juntos. O grupo 5 é rápido e deve ficar pronto antes de mostrar o painel a qualquer comerciante.

**Esforço:** P = até 1 dia · M = 2 a 5 dias · G = mais de 1 semana. Pessoa em meio período, com ajuda de IA. São estimativas **[estimativa]**.

### Resumo

| Nº | Título | Grupo | Esforço |
|---|---|---|:-:|
| S1 | Tirar o serviço de visão da internet e fechar `/evidence` | Segurança | M |
| S2 | O sistema não sobe sem segredos definidos | Segurança | P |
| S3 | Validar a assinatura do webhook de cobrança | Segurança | P |
| S4 | Remover os usuários de demonstração (`admin123`) da produção | Segurança | P |
| S5 | Chave de criptografia de 32 bytes de verdade | Segurança | P |
| S6 | Alerta só para o cliente dono da câmera (push e Telegram) | Segurança | M |
| S7 | Fotos e clipes só por link que expira | Segurança | M |
| S8 | `cliente_id` em toda tabela + Row Level Security | Segurança | G |
| L1 | Trocar o YOLO da Ultralytics no detector de pessoa | Licença | G |
| L2 | Trocar ou desligar o YOLO-Pose | Licença | M |
| L3 | Arquivo LICENSE e cessão do código para a empresa | Licença | P |
| I1 | Subfluxo por padrão e endereço por fabricante | Integração | M |
| I2 | Cadastro de câmera no painel liga o SmartGuard sozinho | Integração | M |
| I3 | Gateway no modelo WireGuard (IP do túnel, bloco `/24`) | Integração | M |
| I4 | Marcar o gateway como OFFLINE | Integração | M |
| I5 | Aviso de "câmera sem imagem" | Integração | P |
| I6 | Ao vivo pela nuvem, com auditoria `video.ver` | Integração | G |
| I7 | Regras e zonas por câmera, horário armado e anti-repetição | Integração | G |
| I8 | Vários servidores do SmartGuard | Integração | M |
| I9 | Medir a capacidade: SmartGuard × Frigate | Integração | M |
| P1 | Editor de zonas e grade de horário no `cloud/` | Painel | M |
| P2 | Avaliar "verdadeiro / alarme falso" e ver o clipe | Painel | M |
| P3 | Tela de Relatórios | Painel | M |
| P4 | Assistente "Adicionar câmeras" | Painel | G |
| P5 | Visão geral: "precisa de atenção" e capacidade | Painel | P |
| P6 | Tela de auditoria | Painel | P |
| P7 | Suporte: chamados com minutos gastos | Painel | M |
| P8 | Área do cliente enxuta | Painel | M |
| P9 | WhatsApp em espera até confirmar o custo | Painel | P |
| J1 | Trocar "Central de Alertas" | Jurídico | P |
| J2 | Neutralizar "ocultação de mercadoria" e "movimentação suspeita" | Jurídico | P |
| J3 | Tirar o portfólio e revisar textos públicos | Jurídico | P |

---

## Grupo 1 — Bloqueadores de segurança (antes de qualquer cliente real)

### S1 · Tirar o serviço de visão da internet e fechar `/evidence` `[segurança]`

**Por quê:** o serviço de visão serve a pasta de fotos e clipes sem login e com CORS aberto a qualquer site. No deploy de nuvem ele fica público. Os nomes dos arquivos são previsíveis (`cam{id}_…_{data}.jpg`), então qualquer pessoa pode baixar imagens de clientes, o que é um incidente de LGPD.

**O que fazer:**
1. Apagar `app.mount("/evidence", …)` em `ai/app/main.py:39`. A API passa a buscar os arquivos pelo endpoint interno com `X-Service-Token` (ver S7).
2. Trocar `allow_origins=["*"]` (`ai/app/main.py:33`) por nada, porque o navegador nunca fala com o serviço de visão. Se precisar, usar só o endereço da API.
3. `render.yaml:43-44`: o `smartguard-vision` deixa de ser `type: web` e vira serviço privado (`pserv`) **[hipótese: confirmar o nome do tipo na documentação do Render]**.
4. `docker-compose.prod.yml:52-53`: tirar `ports: "8090:8090"`. O serviço só fica na rede interna do Docker.
5. Observação: `/streams/{id}/snapshot` (`ai/app/main.py:78`) já só responde a `localhost` (`main.py:52-58`). Isso está certo, mas atrás de um proxy reverso na mesma máquina todo pedido chega como `localhost`. Exigir também o `X-Service-Token` nele.

**Pronto quando:** de fora do servidor, `GET http://<servidor>:8090/evidence/qualquer.jpg` e `GET /health` não respondem; a API continua recebendo eventos e evidências.
**Esforço:** M

### S2 · O sistema não sobe sem segredos definidos `[segurança]`

**Por quê:** a chave do JWT, a da criptografia e o token do serviço de visão têm valor padrão no código. Se alguém esquecer a variável em produção, dá para forjar login de administrador.

**O que fazer:**
1. `backend/src/main/resources/application.yml:35,38,41`: trocar `${JWT_SECRET:SmartGuard…}` por `${JWT_SECRET}`, sem valor padrão, e o mesmo para `CRYPTO_SECRET` e `VISION_SERVICE_TOKEN`.
2. `docker-compose.prod.yml:32-35`: trocar `${VAR:-padrão}` por `${VAR:?defina VAR no .env}`, que interrompe a subida com mensagem. O mesmo vale para `POSTGRES_PASSWORD` (`:28`).
3. `ai/app/config.py:8`: sem padrão. Se `VISION_SERVICE_TOKEN` estiver vazio, o serviço não sobe.
4. Manter os valores de desenvolvimento só em `.env.example` e em um perfil `dev` explícito.
5. Na inicialização, recusar segredo com menos de 32 caracteres.

**Pronto quando:** `docker compose -f docker-compose.prod.yml up` sem `.env` falha com mensagem clara; com `.env` sobe normalmente.
**Esforço:** P

### S3 · Validar a assinatura do webhook de cobrança `[segurança]`

**Por quê:** `/api/billing/webhook` está liberado sem login (`backend/…/security/SecurityConfig.java:64`). Ele aceita qualquer JSON com `externalRef` e marca a fatura como paga (`backend/…/controllers/BillingWebhookController.java:22-33`).

**O que fazer:**
1. Exigir o token ou a assinatura que a plataforma de cobrança envia. No Asaas, é um cabeçalho de token configurado no painel dele **[hipótese: conferir na documentação do Asaas quando a cobrança entrar, Fase 4]**.
2. Comparar em tempo constante (`MessageDigest.isEqual`).
3. Conferir valor e status junto à API da plataforma antes de marcar como paga.
4. Registrar cada chamada na auditoria.

**Pronto quando:** uma chamada sem token válido recebe 401 e a fatura continua em aberto.
**Esforço:** P

### S4 · Remover os usuários de demonstração (`admin123`) da produção `[segurança]`

**Por quê:** as migrações criam `admin@`, `gerente@` e `operador@smartguard.local` com senha `admin123` (`backend/src/main/resources/db/migration-postgres/V2__seed_demo_data.sql`, `V3__auth_users.sql:1-9`, `V15__company_admin_role.sql`).

**O que fazer:**
1. Tirar os dados de demonstração das migrações. Elas rodam em produção também.
2. Colocar esses dados num *seed* que só roda no perfil `dev`.
3. Criar o primeiro administrador por comando ou variável de ambiente, com troca de senha obrigatória e segundo fator.

**Pronto quando:** um banco novo em produção não tem nenhum usuário com `admin123`.
**Esforço:** P

### S5 · Chave de criptografia de 32 bytes de verdade `[segurança]`

**Por quê:** a chave AES-GCM das senhas de câmera é a frase do ambiente "completada" até 32 bytes com um padrão fixo (`backend/…/security/SecretEncryptionService.java:65-71`). Uma frase curta resulta numa chave fraca.

**O que fazer:**
1. Exigir `CRYPTO_SECRET` com 32 bytes aleatórios em Base64. Gerar com `openssl rand -base64 32`.
2. Ou derivar com HKDF/PBKDF2 a partir da frase.
3. Escrever uma migração que decifra com a chave antiga e cifra de novo com a nova.

**Pronto quando:** o sistema recusa uma chave fraca e as senhas de câmera existentes continuam abrindo.
**Esforço:** P

### S6 · Alerta só para o cliente dono da câmera (push e Telegram) `[segurança]`

**Por quê:** cada alerta vai por push para **todos** os aparelhos cadastrados (`fcmPushService.sendToAll`, `backend/…/services/AlertNotifyService.java:53`). O Telegram "geral" (`:59-65`) também não filtra por cliente. Com vários clientes, a foto de um chega no celular de outro.

**O que fazer:**
1. Guardar o token de push por usuário (e portanto por cliente).
2. Trocar `sendToAll` por envio aos usuários do cliente dono da câmera.
3. No modo nuvem, o Telegram "geral" vira canal só da equipe interna e nunca leva foto de cliente.
4. Manter o envio por cliente que já existe (`AlertNotifyService.java:86-92`).

**Pronto quando:** num teste com 2 clientes, o alerta da câmera do cliente A não chega a nenhum aparelho ou chat do cliente B.
**Esforço:** M

### S7 · Fotos e clipes só por link que expira `[segurança]`

**Por quê:** `/api/evidence/files/**` está liberado sem login (`SecurityConfig.java:65`) e o link nunca expira. O evento do SmartGuard aponta direto para o serviço de visão (`evidenceUrl`, `ai/app/detection/event_engine.py:273`).

**O que fazer:**
1. Ao receber o evento (`InternalDetectionController.java:32`), a API copia a foto e o clipe para o nosso armazenamento.
2. A API guarda a chave do arquivo na ocorrência, e não a URL do serviço de visão.
3. O painel pede o arquivo à API, que confere o cliente e devolve um link assinado válido por poucos minutos.
4. O apagamento automático acontece em 30 dias (`apagar_em` no `prototipo/banco/schema.sql`).

**Pronto quando:** um link copiado para outro navegador para de funcionar depois do prazo; um usuário do cliente B recebe 403 na evidência do cliente A.
**Esforço:** M

### S8 · `cliente_id` em toda tabela + Row Level Security `[segurança]`

**Por quê:** o isolamento entre clientes está só no código (`CompanyOpsService.java:396-420`, `requireCustomerScope` / `assertCustomerAccess`). As tabelas antigas (câmeras, alertas) chegam ao cliente pela loja. Basta esquecer um filtro numa consulta nova para vazar dados. Essa regra já está assentada no projeto (CLAUDE.md e `schema.sql`).

**O que fazer:**
1. Criar uma migração que acrescenta `customer_id NOT NULL` em câmeras, alertas, zonas, regras e evidências, preenchido a partir da loja.
2. Ligar o RLS nessas tabelas com a política `customer_id = current_setting('app.cliente_id')`, como no `schema.sql`.
3. A API abre cada requisição de cliente com `SET LOCAL app.cliente_id`, usando um usuário de banco sem `BYPASSRLS`.
4. A equipe interna usa outro papel.

**Pronto quando:** um teste automatizado logado como cliente A tenta ler câmera, alerta e evidência do cliente B por todas as rotas e recebe vazio ou 403, mesmo com o filtro do código removido.
**Esforço:** G

---

## Grupo 2 — Licença (antes de cobrar de alguém)

### L1 · Trocar o YOLO da Ultralytics no detector de pessoa `[licença]`

**Por quê:** `ultralytics>=8.0.0` (`ai/requirements.txt`) e o modelo `yolov8n.pt` (`ai/app/detection/person_detector.py:36-45`, `ai/.env.example`: `YOLO_MODEL`) são AGPL-3.0. Num serviço pago, ou se compra a licença Enterprise ou se abre o código do produto inteiro (docs/06, seção 4). Sem YOLO, o código cai para o HOG do OpenCV (`person_detector.py:49-54`), que é bem mais fraco à noite.

**O que fazer:**
1. Separar o detector atrás de uma interface (`detect(frame) → caixas`), para trocar de modelo sem mexer no resto.
2. Testar candidatos rodando com **ONNX Runtime** (MIT) ou **OpenVINO** (Apache 2.0) em CPU:
   - **RF-DETR Nano/Small** — Apache 2.0 nos tamanhos menores **[hipótese: conferir a tabela de licenças do repositório]**;
   - **D-FINE** — Apache 2.0 **[conferir no repositório]**;
   - **YOLOX** — Apache 2.0 **[hipótese]**;
   - **plano B:** usar o detector do Frigate (MIT) com modelo de licença permissiva.
3. Medir nas nossas câmeras: invasões encenadas detectadas (meta 19 de 20), alarmes falsos por noite e vCPU por câmera (laboratório, Testes 1 a 3).
4. Tirar `ultralytics` e `torch` do `requirements.txt` do serviço de produção.
5. Registrar o modelo escolhido na tabela de licenças do docs/06, com link e data.
6. **Alternativa:** cotar a licença Enterprise da Ultralytics e comparar o custo.

**Pronto quando:** `pip freeze` do serviço de produção não tem `ultralytics`, o modelo novo está na tabela de licenças e o Teste 3 do laboratório passou com ele.
**Esforço:** G

### L2 · Trocar ou desligar o YOLO-Pose `[licença]`

**Por quê:** os comportamentos por pose (ocultação, permanência e outros) usam `yolov8n-pose.pt` pela Ultralytics (`ai/app/detection/pose_detector.py:46,55-57`). É o mesmo problema de AGPL. Esses comportamentos também não fazem parte do MVP (docs/07, seção 2.2).

**O que fazer:**
1. **No MVP:** desligar os comportamentos por pose por configuração e deixar só "pessoa na zona".
2. **Depois:** avaliar RTMPose (MMPose, Apache 2.0 **[hipótese]**) ou MediaPipe Pose (Apache 2.0 **[hipótese]**) exportados para ONNX.

**Pronto quando:** o serviço sobe e detecta pessoa na zona sem carregar nenhum modelo da Ultralytics.
**Esforço:** M

### L3 · Arquivo LICENSE e cessão do código para a empresa `[licença]` `[jurídico]`

**Por quê:** o repositório não tem LICENSE e o app desktop está marcado `UNLICENSED` (`desktop/package.json:7`). Sem documento escrito, o código é do autor e não da empresa. Isso vira problema com investidor, com sócio novo ou numa briga.

**O que fazer:**
1. Fazer um contrato simples de cessão de direitos do código para a empresa, com o advogado, junto da consulta do docs/06.
2. Acrescentar um `LICENSE` proprietário ("todos os direitos reservados").
3. Deixar o repositório privado.
4. Listar as licenças das dependências num `THIRD_PARTY.md`.

**Pronto quando:** existe um documento assinado e o `LICENSE` está no repositório.
**Esforço:** P

---

## Grupo 3 — Integração com a nossa arquitetura

### I1 · Subfluxo por padrão e endereço por fabricante `[integração]`

**Por quê:** o padrão hoje é o fluxo principal (`subtype=0`: `docs/INTELBRAS_RTSP.md:26-31`, comentário em `backend/…/entities/Camera.java:63`). Decodificar alta resolução multiplica a CPU e a banda do cliente. A nossa regra é o subfluxo em H.264, com cerca de 640×360 a 5 quadros/s.

**O que fazer:**
1. Criar a tabela de fabricantes com caminhos de subfluxo, principal e foto, como `fabricantes_rtsp` no `schema.sql`: Intelbras/Dahua `subtype=1`, Hikvision `/Streaming/Channels/{canal}02`.
2. A API monta o endereço a partir do fabricante e do canal. O usuário não digita a URL.
3. Ajustar `DETECTION_EVERY_N_FRAMES` (`ai/app/config.py:18`, padrão 4). Com a câmera já em 5 quadros/s, analisar 1 de cada 1 ou 2 e medir.
4. Avaliar um filtro de movimento barato antes da IA. Hoje não existe (`ai/app/rtsp/stream_manager.py:175-250`).

**Pronto quando:** uma câmera cadastrada sem URL manual abre o subfluxo e o Teste 1 do laboratório registra vCPU e Mbps por câmera.
**Esforço:** M

### I2 · Cadastro de câmera no painel liga o SmartGuard sozinho `[integração]`

**Por quê:** `POST /api/company/cameras` (`CompanyOpsService.java:93-111`) só grava nome e identificador. Não grava RTSP nem chama o SmartGuard. O fluxo de teste e início existe, mas só no app da loja (`backend/…/services/vision/VisionServiceClient.java:38-49`). Sem isso, alguém cadastra duas vezes, que é exatamente o que os fundadores querem evitar.

**O que fazer:**
1. O cadastro recebe dispositivo, canal, usuário e senha. A API gera o `identifier` (o usuário deixa de digitar) e o host `10.200.N.x`.
2. A API chama `VisionServiceClient.testRtsp` (`ai/app/main.py:95`), depois `startStream` (`main.py:106`), e salva o estado.
3. Suspender ou cancelar a assinatura chama `stopStream` (`main.py:115`).
4. Se o teste falhar, a câmera fica "configurando" com o erro visível no painel.

**Pronto quando:** cadastrar a câmera no `cloud/` faz o SmartGuard começar a analisar sem nenhum outro passo, e suspender o cliente para a análise.
**Esforço:** M · depende de I1 e I3

### I3 · Gateway no modelo WireGuard (IP do túnel, bloco `/24`) `[integração]` `[segurança]`

**Por quê:** hoje o gateway é uma `deviceKey` que manda um sinal de vida HTTP e **informa** os próprios endereços de vídeo (`CompanyOpsService.java:358-370`). Isso permite que um aparelho com a chave vazada aponte o cliente para outro endereço. O nosso modelo é túnel WireGuard em `172.30.0.0/16` com as câmeras traduzidas para `10.200.N.0/24` (docs/02, seção 3).

**O que fazer:**
1. Criar uma migração com campos no gateway: `wg_public_key`, `tunnel_ip`, `camera_block` e `local_network`, como no `schema.sql`.
2. Ao "preparar gateway", a API gera as chaves, reserva o próximo IP e o próximo bloco e devolve o arquivo de configuração.
3. Tirar `hlsUrl` e `snapshotUrl` do sinal de vida. Os endereços passam a ser gerados pela API.
4. Registrar o peer no hub WireGuard **[pendente: Fase 1, Teste 4 do laboratório]**.

**Pronto quando:** preparar dois gateways seguidos gera IPs e blocos diferentes sem colisão, e o arquivo de configuração aplica num aparelho de bancada.
**Esforço:** M

### I4 · Marcar o gateway como OFFLINE `[integração]`

**Por quê:** o enum já tem `OFFLINE` (`backend/…/entities/enums/GatewayStatus.java`), mas nada o usa. O código só marca `ONLINE` (`CompanyOpsService.java:361`) e não há nenhuma rotina agendada (`@Scheduled`) no backend. Um gateway desligado aparece "online" para sempre.

**O que fazer:**
1. Ativar `@EnableScheduling`.
2. A cada minuto, ler o último *handshake* de cada peer no hub (`wg show <interface> latest-handshakes`).
3. Se passou de 3 minutos, marcar `OFFLINE`, gravar uma ocorrência `gateway_offline` e avisar o cliente só depois de 10 minutos, para não alarmar numa queda rápida.
4. Enquanto o hub não existir, usar o sinal de vida HTTP como substituto.

**Pronto quando:** tirar o gateway da tomada faz o status virar OFFLINE em até 4 minutos e o aviso chegar ao cliente depois de 10.
**Esforço:** M · depende de I3

### I5 · Aviso de "câmera sem imagem" `[integração]`

**Por quê:** o SmartGuard já manda o estado do vídeo a cada 5 s (`ai/app/rtsp/stream_manager.py:278` → `backend/…/controllers/InternalStreamController.java:36`), mas ninguém avisa quando a câmera para.

**O que fazer:** na mesma rotina de I4, criar a regra: sem `CONNECTED` há mais de 3 minutos → câmera `sem_imagem`, ocorrência `camera_sem_imagem` e aviso ao cliente. Quando a imagem voltar, encerrar a ocorrência.

**Pronto quando:** desligar a câmera gera o aviso, e religar encerra a ocorrência.
**Esforço:** P

### I6 · Ao vivo pela nuvem, com auditoria `video.ver` `[integração]` `[segurança]`

**Por quê:** `GET /api/company/gateways/{id}/live` (`CompanyOpsService.java:373`) devolve um link HLS que o próprio gateway publicou, herança do modelo "PC da loja + MediaMTX + Tailscale". Um MikroTik não roda MediaMTX, e não usamos computador no cliente. Hoje o `cloud/src/pages/LivePage.tsx:54-60` só mostra a foto e o link.

**O que fazer:**
1. Subir um servidor de mídia (MediaMTX ou go2rtc) na **nossa** nuvem. Ele lê o subfluxo pelo túnel e só fica aberto enquanto alguém assiste.
2. Criar `POST /api/cameras/{id}/live`: confere a permissão, grava `video.ver` na auditoria (`backend/…/services/AuditService.java`) e devolve um link WebRTC/HLS assinado, válido por poucos minutos.
3. Usar um player de verdade no `cloud/` (HLS.js ou WebRTC).
4. Alta resolução só sob pedido, com aviso de consumo de banda.
5. Medir a banda no teste 4.10 do laboratório.

**Pronto quando:** o painel mostra o vídeo ao vivo de uma câmera pelo túnel, o vídeo não passa pela API, cada abertura vira uma linha na auditoria e o link copiado expira.
**Esforço:** G · depende de I3

### I7 · Regras e zonas por câmera, horário armado e anti-repetição `[integração]`

**Por quê:** `GET /internal/vision/rules` devolve as mesmas regras para todos os clientes (`backend/…/controllers/InternalVisionConfigController.java:47-55`). O único horário que existe é o de funcionamento da loja (`backend/…/entities/Store.java:40-44`). A anti-repetição é global, 60 s dentro do SmartGuard (`ai/app/config.py:24`). O mecanismo de o SmartGuard **buscar** a configuração na API está certo e fica (`ai/app/detection/backend_config.py:26`).

**O que fazer:**
1. Regras por câmera, com padrão por cliente: objetos, confiança mínima, tamanho mínimo e anti-repetição (como a tela "Funções da IA" da maquete).
2. Zonas com coordenadas de 0 a 1, no formato de `zonas.pontos` do `schema.sql`.
3. Horário armado por câmera (7 dias × 24 horas, no fuso do cliente), aplicado **na API** ao receber o evento (`InternalDetectionController.java:32`).
4. Anti-repetição por câmera também na API (padrão de 2 minutos).
5. Versão da configuração. O SmartGuard informa a versão aplicada e o painel mostra "aplicado".

**Pronto quando:** duas câmeras do mesmo cliente com zonas e horários diferentes geram alertas só dentro de suas zonas e horas, e o painel mostra a versão aplicada.
**Esforço:** G

### I8 · Vários servidores do SmartGuard `[integração]`

**Por quê:** a API conhece um único serviço de visão (`smartguard.vision.base-url`, `application.yml:40`). Com mais câmeras do que um servidor aguenta, é preciso distribuí-las. Se o serviço reiniciar, ele precisa retomar sozinho as câmeras que lhe cabem.

**O que fazer:**
1. Criar a tabela de servidores de vídeo com capacidade medida, como `servidores_video` no `schema.sql`. A câmera aponta para um servidor.
2. A API escolhe o servidor com folga ao cadastrar.
3. Ao subir, o SmartGuard pede à API a lista das suas câmeras e chama `start` para cada uma.

**Pronto quando:** dois serviços de visão dividem as câmeras e reiniciar um deles retoma as câmeras sem ação manual.
**Esforço:** M

### I9 · Medir a capacidade: SmartGuard × Frigate `[integração]`

**Por quê:** não existe nenhum número medido de CPU por câmera, e toda a conta de custos (docs/05, seção 2) depende disso.

**O que fazer:**
1. Rodar o Teste 1 do `laboratorio/` duas vezes: Frigate e SmartGuard, com as mesmas câmeras, subfluxo, 5 quadros/s e o mesmo modelo, se possível depois de L1.
2. Anotar vCPU e Mbps por câmera em `laboratorio/resultados/RESULTADOS.md`.

**Pronto quando:** existem os dois números, de dia e de noite, com 1, 2 e todas as câmeras.
**Esforço:** M

---

## Grupo 4 — Painel `cloud/`: o que falta frente à maquete e aos 8 itens

Referência visual: [painel-maquete/index.html](painel-maquete/index.html). Ela tem os mesmos nomes de menu e a mesma identidade visual do `cloud/`.

| Item pedido pelos fundadores | Hoje no `cloud/` | Tarefa |
|---|---|---|
| Cadastro de clientes, câmeras e gateways | Telas existem, sem fluxo automático | I2, I3, P4 |
| Ao vivo | Foto e link HLS (`LivePage.tsx:54-60`) | I6 |
| Online/offline | `MonitoringPage`; gateway nunca fica offline | I4, I5, P5 |
| Funções da IA | Regras globais; sem editor de zonas | I7, P1 |
| Ocorrências, vídeos e relatórios | Lista com foto; sem clipe, avaliação nem relatórios | P2, P3 |
| WhatsApp e Telegram | Existe; push vaza entre clientes | S6, P9 |
| Planos e mensalidades | Existe; webhook sem assinatura | S3 |
| Acesso por cliente | Existe (`CUSTOMER_USER`); sem RLS | S8, P8 |

### P1 · Editor de zonas e grade de horário no `cloud/` `[painel]`

**Por quê:** o editor de zonas só existe no app da loja (`frontend/src/components/cameras/ZoneEditorPanel.tsx`, 473 linhas). No `cloud/`, a tela de IA (`cloud/src/pages/AiRulesPage.tsx`) só mexe em regras globais.

**O que fazer:**
1. Levar o `ZoneEditorPanel` para o `cloud/` sobre a foto da câmera, pedida à API conforme S7.
2. Acrescentar a grade de 7 dias × 24 horas com os atalhos "Comércio fechado 19h–7h", "Noite 23h–6h", "Sempre" e "Nunca".
3. Mostrar os controles de ajuste fino só para a equipe interna.
4. O botão "Salvar e aplicar" grava pelo endpoint de I7.

**Pronto quando:** dá para desenhar a zona e o horário de uma câmera no `cloud/` e o SmartGuard aplicar na próxima busca de configuração.
**Esforço:** M · depende de I7

### P2 · Avaliar "verdadeiro / alarme falso" e ver o clipe `[painel]`

**Por quê:** a avaliação do cliente é o principal termômetro de qualidade (meta: no máximo 1 alarme falso por câmera por semana). Hoje `cloud/src/pages/AlertsPage.tsx:36-37` mostra só a foto.

**O que fazer:**
1. Botões "Verdadeiro" e "Alarme falso" em cada ocorrência, gravando quem avaliou e quando (`avaliacao`, `avaliada_por`, `avaliada_em` no `schema.sql`), mais a causa do falso.
2. Player do clipe de 8 s com link temporário (S7).
3. Filtros por tipo e por avaliação.

**Pronto quando:** o cliente avalia pelo celular e a avaliação aparece no histórico e nos relatórios.
**Esforço:** M

### P3 · Tela de Relatórios `[painel]`

**Por quê:** os fundadores pediram relatórios, e não há nenhum. São também as métricas que decidem o Portão 3 do piloto (docs/07).

**O que fazer:** por cliente e por semana, mostrar:
- alertas por noite, separados em verdadeiros, falsos e sem avaliação;
- alarmes falsos por câmera, comparados com a meta;
- mediana do tempo entre a detecção e a notificação (meta < 10 s);
- disponibilidade do gateway.

Incluir o botão "Copiar CSV" e uma versão resumida na área do cliente.

**Pronto quando:** a tela mostra as 4 métricas de um cliente real do piloto.
**Esforço:** M · depende de P2 e I4

### P4 · Assistente "Adicionar câmeras" `[painel]`

**Por quê:** a meta é zero visita presencial. O próprio cliente (ou o suporte) precisa achar e ligar as câmeras sem saber o que é RTSP.

**O que fazer:** montar o assistente em 4 passos, como na maquete:
1. escolher o cliente;
2. buscar na rede pelo gateway (ONVIF e portas 554, 80, 8000, 37777);
3. informar o usuário do gravador, recomendando um usuário só de visualização;
4. testar e mostrar a foto de cada canal, para o cliente marcar quais monitorar.

O passo 4 chama o fluxo de I2.

**Pronto quando:** uma pessoa que não é técnica liga 2 câmeras Intelbras de um DVR sem digitar nenhum endereço.
**Esforço:** G · depende de I1, I2 e I3 **[busca pelo gateway: pendente, Fase 1]**

### P5 · Visão geral: "precisa de atenção" e capacidade `[painel]`

**Por quê:** a `OverviewPage` tem números soltos. A equipe precisa ver primeiro o que está quebrado.

**O que fazer:**
1. Lista "Precisa de atenção" com gateways offline e câmeras sem imagem.
2. Indicadores: tempo até o alerta e taxa de alarme falso.
3. Ocupação de cada servidor de vídeo frente à capacidade **medida** (I8 e I9). Enquanto não houver medição, rotular como hipótese.

**Pronto quando:** um gateway offline aparece no topo da visão geral em até 4 minutos.
**Esforço:** P · depende de I4

### P6 · Tela de auditoria `[painel]`

**Por quê:** a tabela e o `AuditService` existem (migração `V6__audit_logs.sql`), mas não há tela. A LGPD exige saber quem viu o vídeo de quem.

**O que fazer:**
1. Criar a tela "Acessos e auditoria", só leitura, com filtros por cliente e por ação (`video.ver`, `zona.editar`, `gateway.preparar`, `ocorrencia.avaliar`, `login`).
2. Na mesma tela, listar os usuários com papel e o estado do segundo fator.
3. Exigir segundo fator para admin e suporte.

**Pronto quando:** abrir o ao vivo de um cliente gera uma linha visível nessa tela.
**Esforço:** P · depende de I6 para `video.ver`

### P7 · Suporte: chamados com minutos gastos `[painel]`

**Por quê:** o custo de suporte por cliente é uma das alavancas da viabilidade (meta de no máximo 30 minutos por cliente por mês, docs/05 e docs/07).

**O que fazer:**
1. Criar a tabela de chamados (`chamados` no `schema.sql`), com status e `minutos_gastos`.
2. O cliente abre o chamado e a equipe atende.
3. Indicador de minutos por cliente no mês.
4. Ações remotas pelo túnel (buscar câmeras, testar câmera, reiniciar gateway) **[pendente: Fase 1]**.

**Pronto quando:** dá para abrir, atender e fechar um chamado, e o indicador de minutos por cliente aparece.
**Esforço:** M

### P8 · Área do cliente enxuta `[painel]`

**Por quê:** o cliente precisa ver em 3 segundos se está tudo funcionando. Hoje ele usa o mesmo menu da equipe, com itens escondidos.

**O que fazer:** montar um menu próprio:
- **Início**, com o status grande ("Tudo funcionando" ou "Atenção em alguma câmera"), as câmeras e os últimos alertas com o botão de avaliação;
- **Ao vivo**;
- **Ocorrências**;
- **Zonas e horários**;
- **Alertas**;
- **Meu plano**;
- **Suporte**.

Usar um layout que funcione bem no celular.

**Pronto quando:** um usuário `CUSTOMER_USER` entra e vê só os próprios dados nesse menu, testado em tela de celular.
**Esforço:** M

### P9 · WhatsApp em espera até confirmar o custo `[painel]`

**Por quê:** o WhatsApp pela API da Meta já existe (`backend/…/services/WhatsAppNotifyService.java:49`), mas cada mensagem tem custo. O preço oficial da mensagem de utilidade ainda não foi confirmado (docs/pendencias.md). Ligado sem controle, vira custo variável por câmera que não está na conta.

**O que fazer:**
1. O WhatsApp fica desligado por padrão em todos os clientes.
2. Quem pedir entra numa fila com o status "pendente".
3. Criar um contador de mensagens por cliente por mês, para alimentar o docs/05.
4. O Telegram continua sendo o canal padrão.

**Pronto quando:** ninguém recebe WhatsApp sem a chave ligada pela equipe, e o painel mostra o volume por cliente.
**Esforço:** P

---

## Grupo 5 — Jurídico e textos

> Regra do projeto: nada de "monitoramento 24h" ou "central" em texto visível ao cliente antes do parecer do advogado sobre o Estatuto da Segurança Privada (docs/06, seção 1).

### J1 · Trocar "Central de Alertas" `[jurídico]`

**Por quê:** "central" sugere central de monitoramento, atividade que pode exigir autorização da Polícia Federal.

**O que fazer:**
- trocar por **"Alertas"** em `frontend/src/layouts/AppLayout.tsx:25` e `frontend/src/pages/AlertsPage.tsx:94`;
- trocar o texto padrão "Status atualizado pela central de alertas." em `backend/…/services/AlertService.java:84` por "Status atualizado no painel.";
- procurar "central" e "24h" em todo o repositório.

**Pronto quando:** a busca por "central" e "24h" não encontra nada em texto visível ao cliente.
**Esforço:** P

### J2 · Neutralizar "ocultação de mercadoria" e "movimentação suspeita" `[jurídico]`

**Por quê:** "Possível ocultação de mercadoria" e "Movimentação suspeita" (`backend/…/services/AlertLabelMapper.java:12-13`) insinuam furto. Um falso positivo pode levar o comerciante a abordar um inocente, com risco de dano moral para ele e para nós. O título do push "🚨 ATENÇÃO" (`AlertNotifyService.java:50`) aumenta o tom.

**O que fazer:**
1. No MVP, desligar esses tipos de alerta (ver também L2).
2. Se voltarem, usar rótulos neutros que descrevem o que a câmera viu: "Pessoa na zona", "Permanência longa", "Movimento de mão junto ao corpo, revisar".
3. Trocar o título do push por "Pessoa na zona · {câmera}".

**Pronto quando:** nenhum texto de alerta usa "suspeita", "ocultação" ou "furto".
**Esforço:** P

### J3 · Tirar o portfólio e revisar textos públicos `[jurídico]`

**Por quê:** o `index.html` e o `style.css` da raiz são um portfólio pessoal, sem relação com o produto (docs/06, seção 4.2). O README descreve o produto como "monitoramento inteligente para lojas".

**O que fazer:**
1. Mover o portfólio para outro repositório.
2. No README e nos textos de instalação, preferir "alertas por IA nas câmeras que você já tem".
3. Levar a pergunta sobre a análise de pose ao advogado, junto com as da seção 1 do docs/06.

**Pronto quando:** a raiz do repositório só tem o produto e o README passou pela regra de linguagem.
**Esforço:** P

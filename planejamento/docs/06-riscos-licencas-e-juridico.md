# 06 — Riscos, licenças e questões jurídicas

> Responde aos itens 15 e 17 do briefing. Escrito em 09/12/2026.
> **Este documento não é parecer jurídico.** Ele organiza o que encontramos e prepara as perguntas para um advogado.

---

## 1. Regulação da segurança privada — o risco nº 1

**O que encontramos [confirmado — textos oficiais citados em fontes.md]:**
- A **Lei 14.967/2024** (Estatuto da Segurança Privada) diz que prestar serviço de segurança privada depende de **autorização prévia da Polícia Federal**.
- O **Decreto 13.012, de 09/06/2026**, regulamentou a lei e diz que **empresas de monitoramento de sistemas eletrônicos de segurança privada dependem de autorização prévia da Polícia Federal** para funcionar, com renovação periódica.
- A página da Polícia Federal sobre o tema falava em prazo de adequação para empresas que já atuavam (art. 60 da lei). Essa página pode ser anterior ao decreto — conferir a situação atual.

**Por que isso nos afeta:** o briefing descreve uma "empresa de monitoramento inteligente de câmeras de segurança". Esse texto, num site ou num contrato, pode bastar para nos enquadrar.

**Três caminhos possíveis** (o advogado decide qual é viável):

| Caminho | Como funciona | Custo / esforço |
|---|---|---|
| A — Obter a autorização | Cumprir os requisitos do decreto e da PF | Alto; a levantar |
| B — Ser software, não serviço de monitoramento | Vender licença de uso de um software de análise de vídeo; quem decide o que fazer com o alerta é o cliente; nada de "central", "24 horas" ou "resposta" | Baixo, **se** o advogado concordar que não há enquadramento |
| C — Parceria com empresa autorizada | Nós fornecemos a tecnologia; a empresa autorizada presta o serviço ao cliente final | Médio; muda o modelo de negócio (ver canal de instaladores em [01-analise-critica.md](01-analise-critica.md), seção 4.2) |

### Perguntas para levar ao advogado

1. Um serviço por assinatura que analisa as câmeras do cliente com IA e envia alertas **só ao próprio cliente**, sem central humana e sem pronta-resposta, se enquadra como "monitoramento de sistemas eletrônicos de segurança" na Lei 14.967/2024 e no Decreto 13.012/2026?
2. Se sim: quais os requisitos, custos e prazos da autorização? Empresa no Simples Nacional pode obter? Qual o prazo de adequação?
3. Se não: que cuidados de linguagem precisamos no site, nos anúncios e no contrato para não sermos enquadrados?
4. Numa parceria com empresa já autorizada, quem responde perante o cliente e perante a PF?
5. Em relação de consumo (residência), até onde podemos limitar a responsabilidade se um alerta falhar e houver furto? (O Código de Defesa do Consumidor anula cláusulas que exoneram totalmente o fornecedor.) E entre empresas (comércio)?
6. LGPD: confirma que somos **operadores** e o cliente é **controlador**? Precisamos de encarregado (DPO)? Podemos hospedar no exterior? Podemos usar imagens marcadas como "alarme falso" para melhorar o sistema?
7. Modelo de contrato de comodato com fidelidade e multa: é válido para consumidor?
8. Trocar o sistema de um roteador homologado (instalar OpenWrt) e desligar o Wi-Fi afeta a homologação Anatel do aparelho?
9. Tributário: qual CNAE, qual anexo do Simples, ISS de qual município?

---

## 2. LGPD — o que precisamos fazer desde o piloto

Imagem de pessoa identificável é dado pessoal. Os pontos abaixo são boas práticas encontradas em várias fontes; **não achamos guia específico da ANPD sobre videomonitoramento** — conferir com o advogado.

| Tema | O que fazer |
|---|---|
| Papéis | Cliente = **controlador** (decide monitorar). Nós = **operador** (processamos por ordem dele). Registrar isso em contrato, com as instruções de tratamento |
| Contrato de tratamento de dados | Anexo ao contrato: finalidade (segurança patrimonial), prazo de guarda, medidas de segurança, lista de fornecedores (VPS, armazenamento) |
| Transferência internacional | Se algum servidor ficar fora do Brasil, precisa de mecanismo legal (ex.: cláusulas-padrão aprovadas pela ANPD) **[a confirmar]** |
| Mínimo necessário | Guardar só foto e clipe de ocorrências; nada de gravação contínua na nossa nuvem |
| Prazo de guarda | 30 dias por padrão, com apagamento automático |
| Biometria | **Não usar reconhecimento facial no MVP.** Biometria é dado sensível e exige muito mais cuidado |
| Aviso às pessoas | O assistente de instalação lembra o cliente de manter placas de "ambiente monitorado"; no comércio, informar os funcionários; nunca câmeras em banheiros e vestiários |
| Uso das imagens para melhorar a IA | Para isso deixamos de ser só operadores. Só com base legal clara, prevista em contrato — ou não usar |
| Incidente | Plano de resposta pronto. Há fontes citando prazo de 3 dias úteis para comunicar a ANPD (Resolução CD/ANPD 15/2024) **[a confirmar no texto oficial]** |
| Segurança | Ver [02-arquitetura.md](02-arquitetura.md), seção 5: criptografia, acesso mínimo à rede do cliente, auditoria |

---

## 3. Anatel

- É proibido **usar ou comercializar** produto de telecomunicação sem homologação; roteadores estão na lista **[confirmado]**.
- Comprar gateways **somente** de modelos homologados no Brasil, com nota fiscal. Conferir o número no sistema de consulta da Anatel antes de cada compra de lote.
- Dúvida a esclarecer: instalar OpenWrt num roteador homologado mantém a regularidade? (pergunta 8 acima). O MikroTik com RouterOS original não tem essa dúvida.

---

## 4. Licenças das tecnologias (item 17)

| Tecnologia | Licença | Uso num serviço pago | Fonte |
|---|---|---|---|
| WireGuard | GPL-2.0 (Linux) e outras por componente | ✅ Usar não obriga a nada; só redistribuir modificado | conhecimento geral |
| RouterOS | Proprietária, licença acompanha o aparelho | ✅ Já paga na compra | **[confirmado]** nível de licença nos anúncios |
| OpenWrt | GPL-2.0 e outras | ✅ Se distribuirmos firmware **modificado** (inclusive em comodato), publicar o código-fonte das partes modificadas | conhecimento geral |
| RTSP | Padrão aberto | ✅ | conhecimento geral |
| ONVIF | Especificação aberta | ✅ Usar como cliente é livre; dizer que um produto é "conforme ONVIF" exige filiação | conhecimento geral |
| Ubuntu Server | Livre | ✅ | conhecimento geral |
| **SmartGuard (código do Gustavo)** | **Sem arquivo de licença** (todos os direitos do autor); app desktop marcado `UNLICENSED` | ⚠️ Só com **acordo escrito** de cessão ou licença do autor para a empresa | **[confirmado — código, 09/12/2026]** |
| **↳ YOLOv8n e YOLOv8n-pose (Ultralytics), usados pelo SmartGuard** | **AGPL-3.0** | ❌ **Conflito.** Trocar o modelo ou comprar licença Enterprise antes de qualquer cliente pagante | **[confirmado — `ai/requirements.txt`, `ai/.env.example`]** |
| ↳ PyTorch | BSD-3 | ✅ | conhecimento geral |
| ↳ OpenCV 4.x (inclui o detector HOG) | Apache 2.0 | ✅ Os pacotes `opencv-python` trazem FFmpeg (LGPL) embutido: manter avisos | conhecimento geral |
| ↳ NumPy, Requests, Pydantic, Uvicorn, python-dotenv, imageio | BSD / Apache 2.0 / MIT | ✅ | conhecimento geral |
| ↳ Spring Boot 4, Spring Security, Flyway Community, jjwt | Apache 2.0 | ✅ | conhecimento geral |
| ↳ Hibernate ORM 7 e dialetos da comunidade | Apache 2.0 (versões antigas eram LGPL) | ✅ | conhecimento geral; conferir a versão que o Spring Boot 4 traz |
| ↳ Java 21 (OpenJDK) | GPL-2.0 com *Classpath Exception* | ✅ Usar uma distribuição gratuita (ex.: Eclipse Temurin) | conhecimento geral |
| ↳ SQLite / sqlite-jdbc / driver PostgreSQL | Domínio público / Apache 2.0 / BSD-2 | ✅ | conhecimento geral |
| ↳ JNA (usado para o cofre de senhas do Windows) | Apache 2.0 ou LGPL (dupla) | ✅ Escolher Apache 2.0 | conhecimento geral |
| ↳ Lombok | MIT | ✅ | conhecimento geral |
| ↳ firebase-admin + Firebase Cloud Messaging | Apache 2.0 (biblioteca); serviço sob os termos do Google | ✅ Gratuito no uso padrão | conhecimento geral |
| ↳ React, Vite, Tailwind, Recharts, Axios, date-fns, React Router | MIT | ✅ | conhecimento geral |
| ↳ Lucide (ícones) | ISC | ✅ | conhecimento geral |
| ↳ Capacitor (app Android) | MIT | ✅ | conhecimento geral |
| ↳ Electron, electron-builder (app desktop) | MIT | ✅ | conhecimento geral |
| ↳ Tailscale (acesso remoto no modo desktop) | Cliente BSD-3; servidor de coordenação é **serviço proprietário** com plano gratuito limitado | ⚠️ Dependência de serviço pago em escala; alternativa aberta: Headscale (BSD-3). Na nossa arquitetura é substituído pelo WireGuard do gateway | conhecimento geral |
| **YOLO Ultralytics (v5, v8, 11, 26)** | **AGPL-3.0** | ❌ Só com licença Enterprise ou abrindo todo o código do serviço | **[confirmado]** |
| D-FINE / RF-DETR (Nano–Large) | Apache 2.0 | ✅ | **[confirmado em comparativo]**; conferir repositório |
| Frigate | MIT (nome e logo são marca registrada) | ✅ Manter aviso; não usar o nome | **[confirmado]** |
| go2rtc / MediaMTX | MIT | ✅ | **[confirmado]** |
| Python | PSF | ✅ | conhecimento geral |
| FastAPI | MIT | ✅ | conhecimento geral |
| PostgreSQL | PostgreSQL License (permissiva) | ✅ | conhecimento geral |
| React / Next.js | MIT | ✅ | conhecimento geral |
| Docker Engine | Apache 2.0 | ✅ No servidor, usar o Docker Engine (grátis). O Docker Desktop tem regras próprias para empresas | conhecimento geral |
| GitHub | Plano gratuito | ✅ Repositórios privados incluídos | conhecimento geral |
| Let's Encrypt | Gratuito | ✅ | conhecimento geral |
| Telegram Bot API | Gratuito | ✅ | conhecimento geral |
| WhatsApp Business Platform | Pago por mensagem | ✅ ~R$ 0,035 por mensagem de utilidade **[anúncio — tabela citada por revendedores]** | ver fontes |

"Conhecimento geral" = não verificado nesta pesquisa; conferir o arquivo de licença antes do lançamento comercial.

### 4.1 Segurança do código do SmartGuard (revisão de 09/12/2026)

Achados da leitura do código, **sem rodar nada**, em ordem de gravidade. Caminhos relativos ao repositório do SmartGuard. Nenhum deles impede usar o projeto como base, mas **todos precisam estar resolvidos antes do primeiro cliente real**. Os itens 1 e 2 envolvem LGPD diretamente.

| # | Achado | Risco | Correção |
|---|---|---|---|
| 1 | O serviço de visão libera sem login a **pasta de evidências** (`/evidence`: fotos e clipes dos alertas), com CORS aberto a qualquer site (`ai/app/main.py:33,39`). A foto ao vivo (`/streams/{id}/snapshot`) já é restrita a `localhost` (`ai/app/main.py:81`). No deploy de nuvem ele fica público (`render.yaml`; `docker-compose.prod.yml` publica a porta 8090) | **Vazamento de imagens de clientes** para qualquer pessoa na internet. Os nomes das evidências são previsíveis (`cam{id}_..._{data}.jpg`) | Serviço de visão só na rede interna; fotos e clipes só pela API, com login e link que expira (docs/02, seção 5) |
| 2 | Fotos enviadas ficam em `/api/evidence/files/**` **sem login** (`SecurityConfig.java:65`) | Menor (nome aleatório), mas o link nunca expira | Links assinados com validade de minutos |
| 3 | O webhook de cobrança (`/api/billing/webhook`) aceita **qualquer chamada sem assinatura** e marca a fatura como paga (`BillingWebhookController.java:22-33`) | Qualquer um que saiba a referência "paga" a fatura | Validar o token/assinatura da plataforma de cobrança |
| 4 | Segredos com **valor padrão no código**: chave do JWT, chave de criptografia e token do serviço de visão (`application.yml`; `docker-compose.prod.yml:32-35`) | Se esquecerem a variável em produção, dá para **forjar login de administrador** | Sem valor padrão: o sistema não sobe sem segredo definido |
| 5 | Usuários de demonstração com senha `admin123` | Acesso trivial se forem para produção | Apagar no perfil de produção |
| 6 | O isolamento entre clientes é **só no código da API** (`CompanyOpsService.java`, funções `requireCustomerScope`/`assertCustomerAccess`); **não há Row Level Security**. As tabelas antigas (câmeras, alertas) ligam ao cliente pela loja, não por `cliente_id` | Um esquecimento numa consulta nova vaza dados de outro cliente | `cliente_id` em toda tabela + RLS (regra já assentada no `schema.sql`) |
| 7 | O gateway se identifica só por uma chave enviada no batimento e pode **gravar qualquer endereço de vídeo/foto** que o painel depois mostra (`CompanyOpsService.java:358-370`) | Um aparelho com chave vazada aponta o cliente para outro endereço | Gateway autenticado pelo túnel WireGuard; endereços gerados pela API, nunca informados pelo aparelho |
| 8 | A chave AES-GCM das senhas de câmera é a frase do ambiente "completada" até 32 bytes, sem derivação (`SecretEncryptionService.java:65-71`) | Chave fraca se a frase for curta | Exigir chave aleatória de 32 bytes (ou derivar com HKDF) |

**Ponto positivo:** senhas de câmera cifradas com AES-GCM, chave fora do banco, BCrypt nas senhas de usuário, limite de tentativas de login, tabela de auditoria e textos que dizem "não declara furto".

### 4.2 Linguagem do SmartGuard e a regra jurídica

- O painel da loja usa **"Central de Alertas"** (`frontend/src/layouts/AppLayout.tsx:25`, `frontend/src/pages/AlertsPage.tsx:94`; também `backend/.../AlertService.java:84`). Pela seção 1 (caminho B), trocar por **"Alertas"** ou **"Ocorrências"** antes de mostrar a cliente.
- O alerta **"Possível ocultação de mercadoria"** (`AlertLabelMapper.java:12`) insinua furto, mesmo com o aviso "não confirma furto". Junto com o rótulo "suspeita", pode levar o comerciante a abordar alguém com base num falso positivo, com risco de dano moral para ele **e** para nós. Sugestão: deixar desligado no MVP e, se voltar, usar um rótulo neutro ("movimento de mão junto ao corpo — revisar").
- O README descreve o produto como "monitoramento inteligente para lojas". Evitar "monitoramento" sozinho em material comercial até o parecer: preferir "alertas por IA nas suas câmeras".
- Os comportamentos por pose analisam o corpo das pessoas. **Não é biometria** (não identifica ninguém), mas vale levar a pergunta ao advogado junto com as da seção 1.
- O `index.html` da raiz do repositório é um portfólio pessoal, sem relação com o produto. Tirar do repositório do produto antes de mostrar a terceiros.

---

## 5. Matriz de riscos

Probabilidade e impacto: **A**lto, **M**édio, **B**aixo.

### Jurídicos

| Risco | Prob. | Impacto | Como reduzir |
|---|:-:|:-:|---|
| Enquadramento no Estatuto da Segurança Privada sem autorização | M | **A** | Parecer jurídico **antes** de vender; linguagem de software; parceria com empresa autorizada |
| Cliente processa por furto que o sistema "não pegou" | M | A | Contrato claro (ferramenta de apoio, sem garantia de resultado); registros de status; seguro de responsabilidade civil a cotar |
| Incidente de vazamento de imagens | B | A | Segurança da seção 2; guarda mínima; plano de resposta |
| Uso de modelo de IA com licença incompatível | **A** | A | **Já acontece: o SmartGuard usa YOLOv8 (AGPL).** Trocar o modelo antes do piloto pago; tabela de licenças; nada de Ultralytics sem licença |
| Código do produto sem dono definido | M | A | O SmartGuard não tem licença no repositório: contrato de sócios com cessão da propriedade intelectual para a empresa |
| Gateway sem homologação | B | M | Só modelos homologados, com nota |

### Técnicos

| Risco | Prob. | Impacto | Como reduzir |
|---|:-:|:-:|---|
| Processamento por câmera mais caro que o previsto | M | **A** | Teste de bancada antes de definir preço; técnicas da seção 4 do doc 04 |
| Alarmes falsos demais → cancelamento | **A** | A | Zonas, horários, confirmação em vários quadros, botão "falso", metas do piloto |
| DVRs incompatíveis (sem RTSP, sem subfluxo, H.265) | M | M | Lista de compatibilidade; teste antes de cobrar; devolução da adesão |
| Internet fraca do cliente (upload) | M | M | Subfluxo leve; aviso automático de instabilidade |
| IP das câmeras muda | **A** | M | Redescoberta por MAC/ONVIF (doc 02, seção 3.3) |
| Servidor único cai | M | A | Backups fora; separar o vídeo cedo; monitoramento |
| Atualização de gateway "mata" aparelhos | B | A | Atualização em lotes, com volta atrás |
| SmartGuard não atinge o custo ou a precisão necessários (sem filtro de movimento, fluxo principal por padrão) | M | M | Medir lado a lado com o Frigate no laboratório; Frigate como plano B |

### Financeiros

| Risco | Prob. | Impacto | Como reduzir |
|---|:-:|:-:|---|
| Gateways perdidos em cancelamentos | M | M | Adesão, fidelidade, multa, etiqueta de devolução |
| Custo de aquisição de cliente alto | **A** | A | Canal de instaladores; indicação; foco em comércio |
| Inadimplência | M | M | Cartão recorrente e Pix Automático; suspensão automática |
| Preço residencial não vende | **A** | M | Começar por comércio; testar preços nas entrevistas |
| Câmbio (servidores em dólar ou euro) | M | B | Preferir fornecedor em reais até ter escala |

### Operacionais

| Risco | Prob. | Impacto | Como reduzir |
|---|:-:|:-:|---|
| Suporte consome o tempo dos sócios | **A** | A | Instalação guiada, diagnóstico automático, base de ajuda com fotos |
| Dependência de uma pessoa que "sabe tudo" | M | A | Tudo documentado nesta pasta; configuração gerada por código |
| Logística de envio e devolução | M | M | Integração com plataforma de fretes; estoque pequeno |
| Concorrente grande (fabricante) lança o mesmo de graça | M | A | Foco em câmeras de **qualquer** marca e em comércio; atendimento próximo |

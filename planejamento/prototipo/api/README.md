# Contrato da API — painel, gateway e SmartGuard

> Rascunho de 09/12/2026. Base: fluxos do [docs/02](../../docs/02-arquitetura.md) (seções 4 e 4.9), o nosso [schema.sql](../banco/schema.sql) e o código do Gustavo (repositório `Sistena-de-seguran-a`, lido sem executar).

## O que é

[openapi.yaml](openapi.yaml) é o **contrato**: a lista de endereços (rotas) que a API central oferece, o que cada uma recebe e devolve, e quem pode chamar. Serve para o painel, o SmartGuard e a API serem construídos em paralelo sem um esperar o outro.

Ele cobre só a integração que o docs/02 descreve: clientes, gateways, câmeras, funções da IA (zonas, horários, regras), configuração gerada para o SmartGuard, eventos, ocorrências, ao vivo, notificações, planos e cobrança, usuários e auditoria.

**Como abrir:** cole o conteúdo do arquivo em <https://editor.swagger.io>. A página mostra cada rota com exemplos, organizada por assunto. Não precisa instalar nada.

## Como ler

- **Três tipos de chamador.**
  - O painel usa login com **JWT**. O token traz o papel e o `clienteId`.
  - O SmartGuard usa a **chave de serviço** `X-Service-Token`, a mesma que o código do Gustavo já usa.
  - O provedor de cobrança chama um **webhook com assinatura**.
- **`x-existe-no-smartguard`** diz onde a rota já existe no código do Gustavo, com `Arquivo.java:linha`. Quando não há rota, aponta a tabela.
- **`x-falta`** resume o que ainda precisa mudar.
- Rotas que já existem mantêm o nome dele (`/company/...`, `/internal/...`). Rotas novas usam o mesmo prefixo com nomes em português.
- As rotas `/streams/...` e `/health` são do **próprio SmartGuard** (porta 8090), e quem chama é a API. Elas aparecem com outro endereço de servidor.

### As decisões que o contrato fixa

1. **O SmartGuard busca a configuração; a API não empurra.** A rota é `GET /internal/vision/config?servidor=vid-01`, com versão e resposta 304 quando nada mudou. Isso amplia o que `backend_config.py` já faz hoje: ele busca zonas e regras a cada 20 s.
2. **Cadastrar câmera é um passo só.** Ao gravar a câmera, a API monta o endereço do **subfluxo**, chama `/streams/test` e depois `/streams/start` no servidor do SmartGuard que tiver vaga.
3. **A ingestão de eventos é idempotente.** Mandar o mesmo `idEventoMotor` de novo não duplica a ocorrência nem notifica outra vez. O horário armado e a anti-repetição são aplicados pela API.
4. **O ao vivo devolve só um link temporário** do servidor de mídia. O vídeo não passa pela API, e cada acesso grava `video.ver` na auditoria.
5. **Foto e clipe só saem por link temporário.** Hoje o SmartGuard serve esses arquivos sem senha.
6. **O webhook de cobrança confere a assinatura.** Hoje aceita qualquer chamada.

## Nosso `schema.sql` × migrações do SmartGuard

As migrações dele estão em `backend/src/main/resources/db/migration-postgres/`, de V1 a V16, para PostgreSQL. A pasta `migration/`, de V1 a V12, é a versão para SQLite do app de loja.

**Diferença de modelo.** Ele organiza assim: `customers` → `stores` (lojas) → `cameras`. Nós organizamos assim: `clientes` → `gateways` → `dispositivos` → `cameras`. A câmera dele não tem `customer_id` próprio: o dono é descoberto passando pela loja.

| Assunto | Nosso schema.sql | SmartGuard (migração) | Diferenças | Recomendação |
|---|---|---|---|---|
| Clientes | `clientes`: tipo PF/PJ, CPF/CNPJ validado, fuso, status, aceite dos termos | `customers` (V14) + canais de alerta (V16) | Ele não tem tipo, fuso, status (só `active`) nem aceite LGPD. O documento não é validado nem único | Base dele + colunas nossas: tipo, fuso, status, aceite dos termos |
| Lojas | — | `stores` (V1, `customer_id` em V14) | Não temos. Para ele, a loja guarda o horário de funcionamento e o vínculo das câmeras | Manter `stores` como "local do cliente" (um cliente pode ter 2 lojas). Ligar o gateway e as câmeras a ela **e** ao `cliente_id` |
| Usuários e papéis | `usuarios`: papel com CHECK, `cliente_id`, 2º fator obrigatório para a equipe | `users` + `roles` + `user_roles` (V1/V3), `customer_id` (V16) | Os papéis dele são tabela, os nossos texto. Ele não tem 2º fator | Manter as tabelas dele e acrescentar o 2º fator e a regra "equipe = sem `customer_id`" |
| Planos | `planos`: preço, câmeras incluídas, preço da câmera extra | `plans` (V14) | Os dois usam **centavos**. Ele não tem preço de câmera extra. Os preços gravados lá (R$ 100/2 câmeras etc.) não são as hipóteses A/B/C do docs/05 | Base dele + `preco_camera_extra_centavos`. Preços só depois das entrevistas |
| Assinaturas | `assinaturas`: no máximo 1 ativa por cliente, adesão, vencimento, fidelidade | `subscriptions` (V16) | Ele não tem adesão, dia de vencimento, fidelidade nem a trava de "uma ativa" | Base dele + essas colunas e o índice único parcial |
| Cobranças | `cobrancas`: forma (Pix, cartão…), `id_externo` único | `invoices` (V16) | Parecidas. O `external_ref` dele não é único, então o webhook pode baixar a mesma fatura duas vezes | Base dele + `UNIQUE (external_ref)` |
| Servidores de vídeo | `servidores_video`: capacidade medida | — | Ele usa uma URL só, `smartguard.vision.base-url` | Usar a nossa: sem ela não há como ter mais de um servidor |
| Gateways | `gateways`: IP do túnel, bloco `/24`, chave WireGuard, rede local, senha cifrada, 9 estados | `gateways` (V14) + `snapshot_url`/`hls_url` (V16) | Ele tem `device_key`, só os estados PENDING/ONLINE e não tem túnel nem bloco. A ideia de "gateway publica HLS" não cabe num MikroTik | **Usar a nossa** e manter `device_key` como identificador de pareamento |
| Aparelhos na rede | `dispositivos`: MAC, IP, fabricante | — | Não existe no código dele | Usar a nossa (busca de câmeras pelo gateway) |
| Endereços por fabricante | `fabricantes_rtsp` | — | O caminho dele é digitado ou fixo para Intelbras | Usar a nossa |
| Câmeras | `cameras`: `cliente_id`, canal, resolução, fps, servidor, status | `cameras` (V1) + RTSP e senha cifrada (V4) + remoto (V9) | Ele não tem `cliente_id` e tem `identifier` digitado à mão. Os campos RTSP ficam na própria câmera | Base dele + `cliente_id`, `servidor_video_id`, resolução e fps. O `identifier` passa a ser gerado pela API |
| Zonas | `zonas`: uma linha por zona, polígono 0–1, objetos, tamanho mínimo | `camera_zones` (V11): um JSON de texto por câmera | O JSON dele é solto e não dá para validar no banco | Usar a nossa. O SmartGuard continua recebendo `zonesJson`, agora **gerado** a partir das linhas |
| Horários | `horarios`: por câmera e dia, atravessando a meia-noite | — (só o horário da loja) | Não existe por câmera | Usar a nossa |
| Regras de IA | — (thresholds no MVP) | `behavior_rules` (V11, com `camera_id`), `detection_configurations` (V1) | Ele tem mais recursos: 14 comportamentos. O jeito como o SmartGuard lê as regras hoje é global | Usar a dele e passar a filtrar por câmera e cliente |
| Ocorrências | `ocorrencias`: tipo, confiança, `id_evento_motor` único, avaliação, `apagar_em` (30 dias) | `alerts` (V1) + `alert_evidences` + `alert_feedback` (V11) + `occurrence_history` | Ele não tem idempotência, prazo de guarda nem `cliente_id` direto. A avaliação fica em outra tabela | Base dele + `cliente_id`, `id_evento_motor UNIQUE` e `apagar_em` com rotina de apagamento |
| Notificações | `notificacoes`: um registro por envio, com status | — (envia sem registrar) | Sem isso não há como medir o tempo até o alerta | Usar a nossa |
| Push no celular | — | `device_push_tokens` (V10) | Ele tem e nós não. Hoje envia para **todos** os aparelhos | Manter a dele + `cliente_id` e filtro por cliente |
| Suporte | `chamados`: minutos gastos | — | Ele não tem | Usar a nossa (mede o custo de suporte do docs/05) |
| Auditoria | `auditoria`: usuário, cliente, entidade, detalhes JSON | `audit_logs` (V6): ação, e-mail, texto | A dele não tem `cliente_id` nem entidade | Base dele + `cliente_id`, entidade e detalhes JSON. Tirar o UPDATE/DELETE da aplicação |
| Amostras de treino | — | `training_samples` (V12) | Fora do nosso MVP | Manter. Exige consentimento e prazo (LGPD) antes de usar imagem de cliente |
| Configurações | — | `app_settings` (V7/V8) | Valores globais do app de loja | Manter só o que é global de verdade. O que é por cliente vai para as tabelas do cliente |

### Convenções

| Ponto | Nosso | Dele | Adotar |
|---|---|---|---|
| Chave primária | `bigint GENERATED ALWAYS AS IDENTITY` | `BIGSERIAL` | A dele. Na prática dá no mesmo, e migrar custa trabalho à toa |
| Dinheiro | centavos (`integer`) | centavos (`integer`) | Igual ✅ |
| Datas | `timestamptz` | `TIMESTAMPTZ` | Igual ✅ |
| Estados | texto minúsculo com `CHECK` | `VARCHAR` maiúsculo (enum Java), sem `CHECK` | Manter os nomes dele e **acrescentar `CHECK`** |
| Isolamento | `cliente_id` em toda tabela + **Row Level Security** | Filtro no código (`assertCustomerAccess`), sem RLS | **Nossa regra.** Acrescentar `cliente_id` onde falta e ligar o RLS, começando por câmeras, ocorrências e zonas |
| Chaves compostas `(id, cliente_id)` | Impedem a câmera de um cliente de apontar para o gateway de outro | Não tem | Nossa |

**Resumo da recomendação:** continuar nas migrações do Gustavo, porque o código já roda sobre elas, e acrescentar o que o nosso modelo resolve e o dele não. São quatro pontos:

1. `cliente_id` com RLS.
2. Gateway com túnel e bloco de endereços.
3. Tabelas `servidores_video`, `fabricantes_rtsp`, `dispositivos`, `horarios` e `notificacoes`.
4. Idempotência e prazo de guarda nas ocorrências.

Cada item vira uma migração nova (V17 em diante). O `schema.sql` fica como referência do modelo-alvo.

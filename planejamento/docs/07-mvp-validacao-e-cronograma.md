# 07 — Validação, MVP e cronograma

> Responde aos itens 12, 13 e 16 do briefing. Escrito em 09/12/2026.
> Premissa do cronograma: **2 pessoas em meio período**, programando com ajuda de IA. Com dedicação integral, os prazos caem pela metade.

---

## 1. O que validar antes de investir dinheiro (item 13)

Cada item tem um **critério de aprovação**. Se um item reprovar, paramos e repensamos antes de seguir.

| # | Pergunta | Como responder | Custo | Aprovado se… |
|---|---|---|---:|---|
| 1 | **Podemos vender isso sem autorização da PF?** | Consulta com advogado (perguntas em [06](06-riscos-licencas-e-juridico.md)) | a cotar | Há um caminho (A, B ou C) com custo e prazo aceitáveis |
| 2 | **O SmartGuard serve?** | Avaliar código e licença (checklist em [04](04-ia-e-processamento.md)) | R$ 0 | Licença permite SaaS e ele faz pelo menos o que o Frigate faz. Senão: Frigate. **Status em 09/12/2026:** código lido ([04](04-ia-e-processamento.md), seção 1). Faz mais que o Frigate em comportamentos e notificações, mas **reprova na licença** enquanto usar o YOLO da Ultralytics (AGPL-3.0). Aprova se trocar o modelo |
| 3 | **Quanto custa processar uma câmera?** | Teste de bancada ([laboratorio/](../laboratorio/README.md)) | R$ 0 | Medido ≤ 0,5 vCPU por câmera em subfluxo 5 q/s sem aceleração |
| 4 | **A IA acerta à noite?** | 7 noites com as nossas câmeras + 20 invasões encenadas | R$ 0 | ≥ 19/20 detectadas e ≤ 1 alarme falso por câmera por semana |
| 5 | **Alguém paga?** | 10 conversas com comerciantes + 3 com instaladores (roteiro abaixo) | R$ 0 | ≥ 3 aceitam um piloto **com compromisso** (pagamento simbólico, carta de intenção ou indicação) |
| 6 | **Os DVRs deles são compatíveis?** | Pedir modelo do DVR e foto do menu de rede nas conversas | R$ 0 | ≥ 70% têm RTSP com subfluxo |
| 7 | **O gateway aguenta a vida real?** | Testes de queda de energia, internet, CGNAT e 4G | R$ 260–500 | Critérios do [03](03-gateway.md), seção 4 |
| 8 | **Quanto de internet o cliente gasta?** | Medir no teste de bancada | R$ 0 | ≤ 0,5 Mbps de upload por câmera |

Os itens 1 a 6 custam praticamente zero e podem andar **ao mesmo tempo** nas três primeiras semanas.

### Roteiro de conversa com comerciantes

Regra: perguntar sobre **o que já aconteceu**, não sobre o que a pessoa "acha que faria". "Eu teria interesse" não vale nada.

1. Você tem câmeras? Quantas, de que marca, e onde fica o gravador?
2. Quando foi a última vez que você olhou as gravações? Por quê?
3. Já teve arrombamento, furto ou invasão? O que aconteceu, e como você ficou sabendo?
4. Hoje você paga algum serviço de alarme ou monitoramento? Quanto? O que acha dele?
5. Se alguém entrar no seu comércio às 3 da manhã, o que você gostaria que acontecesse?
6. *(Só depois de ouvir tudo, mostrar a ideia em uma frase.)* "Suas câmeras atuais avisam no seu celular, com foto, quando alguém entra fora do horário."
7. Quanto isso valeria por mês para você? *(Ouvir o número antes de mostrar qualquer preço.)*
8. Topa testar por 30 dias com um valor simbólico de R$ 30 no piloto?
9. Pode me mandar uma foto da etiqueta do seu gravador?

### Roteiro de conversa com instaladores

1. Quantos clientes com DVR/NVR você atende? Que marcas instala mais?
2. Seus clientes pedem "alerta no celular"? O que você oferece hoje?
3. Você revende algum serviço mensal? Quanto ganha por cliente?
4. Venderia um serviço de alertas com IA com comissão recorrente? Quanto precisaria ganhar?
5. Quais problemas seus clientes têm com os aplicativos dos fabricantes?

---

## 2. O MVP (item 16)

### 2.1 Princípio

**Prometer pouco e acertar sempre.** O MVP faz uma coisa: avisar, com foto, quando uma pessoa aparece numa zona escolhida, no horário escolhido. E avisar quando uma câmera ou o gateway cai.

### 2.2 Dentro e fora

| Dentro do MVP | Fora do MVP (depois) |
|---|---|
| Pessoa na zona, no horário armado | Furto, "saiu sem comprar", comportamento suspeito |
| Alerta por Telegram com foto | WhatsApp, app nativo |
| Histórico com foto e clipe curto | Gravação contínua na nuvem |
| Botão "verdadeiro / alarme falso" | Treinar modelo próprio |
| Aviso de câmera sem imagem e gateway offline | Detecção de câmera tampada ou virada |
| Área do cliente: câmeras, zona, horário, histórico | Vários usuários por cliente, condomínio |
| Área administrativa: clientes, gateways, câmeras, status, ocorrências | Cobrança automática (entra na fase 4) |
| Gateway: 1 modelo, configuração gerada por comando | Atualização automática em massa |
| Busca de câmeras + teste de endereço por fabricante (Intelbras e Hikvision) | Outras marcas (via ONVIF, fase seguinte) |

### 2.3 Estrutura do código

```
prototipo/
├── banco/            schema.sql — o modelo de dados (já esboçado)
├── api/              FastAPI: cadastro, permissões, eventos, status, geração de configuração
├── ponte-eventos/    escuta o motor de IA e envia ocorrências à API
├── painel/           Next.js: área administrativa e área do cliente no mesmo sistema
├── gateway/          modelos de configuração (RouterOS ou OpenWrt) preenchidos pela API
└── infra/            docker-compose do servidor único do piloto, scripts de backup
```

O modelo de dados está esboçado em [prototipo/banco/schema.sql](../prototipo/banco/schema.sql).

> **Proposta após ler o código do SmartGuard (09/12/2026), aguardando decisão em [pendencias.md](pendencias.md):** o repositório do Gustavo já cobre boa parte desta estrutura. Não precisamos escrever tudo do zero:
>
> | Planejado aqui | No repositório dele | Situação |
> |---|---|---|
> | `api/` (FastAPI) | `backend/` (Java 21, Spring Boot) | Propor usar o Spring Boot como a API, no lugar do FastAPI |
> | motor de IA + `ponte-eventos/` | `ai/` (Vision Service, FastAPI) | Já envia eventos ao backend; falta trocar o modelo AGPL e ler o subfluxo |
> | `painel/` (Next.js) | `cloud/` (React, Vite, Tailwind) | Telas começadas; lacunas em [02](02-arquitetura.md), seção 4.9 |
> | `banco/schema.sql` | migrações Flyway (V14–V16) | Conciliar com o nosso schema: cliente_id em tudo + RLS |
> | `gateway/`, `infra/` | Tailscale + MediaMTX | Divergem do gateway WireGuard com tradução de endereços |
>
> A maquete clicável em [prototipo/painel-maquete/index.html](../prototipo/painel-maquete/index.html) mostra o painel-alvo. As tarefas para levar o repositório dele até lá ficam em [prototipo/backlog-integracao.md](../prototipo/backlog-integracao.md).

### 2.4 Ordem de construção

Cada passo termina com algo que funciona de ponta a ponta, mesmo que feio. Se a proposta acima for aceita, os passos 3, 5 e 6 viram **adaptar** o código do Gustavo, em vez de escrever do zero:

1. **Túnel + vídeo:** um gateway na bancada, um VPS, o motor de IA lendo a câmera pelo túnel.
2. **Evento → Telegram:** pessoa na frente da câmera → mensagem com foto no celular. *(Aqui o protótipo já "funciona".)*
3. **Banco + API:** clientes, gateways, câmeras, ocorrências. O evento passa a ser gravado.
4. **Gerador de configuração:** a API gera a configuração do motor de IA a partir do banco.
5. **Área administrativa:** cadastrar cliente, gerar gateway, ver status.
6. **Área do cliente:** ver câmeras, desenhar zona, escolher horário, ver histórico, marcar alarme falso.
7. **Busca de câmeras e assistente de instalação.**
8. **Status:** gateway offline e câmera sem imagem.

---

## 3. Cronograma (item 12)

```
Semana   1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16  17  18
Fase 0  ███████████                                                            Validação barata
Fase 1          ███████████                                                    Gateway e túnel
Fase 2                      ███████████████████████                            MVP
Fase 3                                              ███████████████            Piloto
Fase 4                                                              ███████████ Primeiros pagantes
          ▲ Portão 1        ▲ Portão 2                          ▲ Portão 3      ▲ Portão 4
```

### Fase 0 — Validação barata (semanas 1 a 3)
- SmartGuard avaliado ou descartado. *(Código lido em 09/12/2026; falta decidir a troca do modelo e medir lado a lado com o Frigate.)*
- Consulta com advogado.
- Teste de bancada: 7 noites, métricas de CPU, banda e alarmes falsos.
- 10 conversas com comerciantes, 3 com instaladores.

**Portão 1 — seguir?** Há caminho jurídico; custo por câmera medido cabe no preço; pelo menos 3 pilotos com compromisso.

### Fase 1 — Gateway e túnel (semanas 3 a 5)
- Comprar 1 MikroTik hEX seminovo + 1 candidato OpenWrt.
- Hub WireGuard num VPS; tradução de IPs; motor de IA lendo câmera pelo túnel.
- Bateria de testes de queda (energia, internet, CGNAT, 4G).

**Portão 2 — qual gateway?** Escolher um modelo para a frota.

### Fase 2 — MVP (semanas 5 a 11)
- Passos 2 a 8 da seção 2.4.
- Contrato, política de privacidade e termos de uso (com o advogado).

### Fase 3 — Piloto (semanas 11 a 15)
- 3 a 5 clientes reais, com valor simbólico.
- Medir: alarmes falsos por câmera por semana, invasões encenadas, tempo até o alerta, horas de suporte por cliente, quedas do gateway.

**Portão 3 — o produto funciona?** Metas do piloto atingidas ([04](04-ia-e-processamento.md), seção 6) e suporte ≤ 30 minutos por cliente por mês.

### Fase 4 — Primeiros pagantes (semanas 15 a 18)
- Cobrança recorrente (ex.: Asaas — cartão, Pix Automático e boleto).
- Instalação guiada sem ajuda humana.
- Meta: 10 clientes pagando o preço cheio.

**Portão 4 — escalar?** Com 10 pagantes e números reais, refazer [05-custos-e-viabilidade.md](05-custos-e-viabilidade.md) e decidir: investir em marketing, em canal de instaladores, ou ajustar o produto.

---

## 4. Investimento até o Portão 4

| Item | Valor | Quando |
|---|---:|---|
| Consulta jurídica | a cotar | Fase 0 |
| 2 gateways de teste (hEX + candidato OpenWrt) | R$ 410–680 | Fase 1 |
| VPS (4 meses) | R$ 320–400 | Fases 1 a 4 |
| Domínio | R$ 40–60 | Fase 1 |
| 5 gateways para o piloto | R$ 1.000–1.500 | Fase 3 |
| Fretes do piloto | R$ 150–300 | Fase 3 |
| Contrato e política de privacidade | a cotar (pode vir na mesma consulta) | Fase 2 |
| **Total sem jurídico** | **~R$ 1.900–2.950** | |

Valores **[estimativa]** a partir dos preços em [03-gateway.md](03-gateway.md) e [05-custos-e-viabilidade.md](05-custos-e-viabilidade.md).

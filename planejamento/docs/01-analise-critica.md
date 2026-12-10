# 01 — Análise crítica do projeto

> Primeira leitura completa do briefing ([00-briefing-original.md](00-briefing-original.md)), feita em 09/12/2026.
> Pesquisas de preço, licença e legislação feitas na mesma data; fontes em [fontes.md](fontes.md).
>
> **Como ler os números deste documento**
>
> | Marca | Significado |
> |---|---|
> | **[confirmado]** | Visto em fonte oficial ou documentação do próprio fornecedor, na data indicada. |
> | **[anúncio]** | Preço visto em loja ou marketplace. Muda sem aviso; serve de ordem de grandeza. |
> | **[estimativa]** | Conta nossa, com as premissas escritas ao lado. |
> | **[hipótese]** | Só vale depois de um teste nosso. Nunca use para fechar preço com cliente. |

---

## Resumo em dez linhas

1. **A ideia é boa e o mercado existe** — já há empresas brasileiras cobrando de R$ 69,90 a R$ 129 por câmera por mês para colocar IA em câmeras existentes. Isso prova demanda, mas também significa que não estamos sozinhos.
2. **O maior risco hoje não é técnico, é jurídico:** o Estatuto da Segurança Privada (Lei 14.967/2024), regulamentado pelo Decreto 13.012 de junho de 2026, exige autorização prévia da Polícia Federal para empresas de *monitoramento de sistemas eletrônicos de segurança*. Precisamos de um parecer de advogado **antes** de vender o primeiro plano.
3. **O SmartGuard é o projeto do Gustavo** (código lido em 09/12/2026): já é um sistema quase inteiro, com API Java/Spring Boot, serviço de visão em Python e um painel multi-cliente começado (`cloud/`). É aproveitável como base do produto, mas não como está. Ele roda o fluxo principal, tem pontos de segurança graves ([06](06-riscos-licencas-e-juridico.md), seções 4.1 e 4.2) e nasceu para rodar no computador da loja. Detalhes em [04](04-ia-e-processamento.md), seção 1. O **Frigate** (MIT) continua como referência de medição e plano B.
4. **O YOLO da Ultralytics (YOLOv8, YOLO11) é AGPL-3.0**, e o SmartGuard usa hoje `yolov8n.pt`, confirmado no código. Usar dentro de um serviço pago exige licença comercial ou abrir todo o nosso código. Há modelos com licença Apache 2.0 que resolvem isso.
5. **A arquitetura está no caminho certo** (gateway sai para a nuvem, sem abrir porta no roteador), mas tem **três furos técnicos** que quebram na primeira instalação real: todas as casas usam a mesma faixa de IP; as câmeras não sabem responder pelo gateway; e o IP das câmeras muda sozinho. Os três têm solução conhecida (detalhes na seção 3).
6. **O custo que decide o negócio é o processamento por câmera.** Pelas referências públicas, fica entre R$ 2 e R$ 20 por câmera por mês em servidor só com CPU — uma diferença de 10 vezes que só o nosso teste vai resolver.
7. **R$ 100 por mês para 1–2 câmeras é viável no cenário médio** (sobra algo como R$ 35–50 por cliente depois de impostos, taxas, servidor e suporte), **mas é frágil**: se o processamento custar o dobro, ou se os alertas forem por WhatsApp pago, a margem some.
8. **Residência é o pior público para começar.** Câmeras novas de R$ 130–200 já vêm com detecção de pessoa e aplicativo grátis. Comércio fora do horário de funcionamento é onde a proposta é mais forte e mais fácil de vender.
9. **O gateway de R$ 100–150 é possível** (há roteadores compatíveis com OpenWrt nessa faixa), mas o ideal para o piloto é o MikroTik hEX que vocês já consideraram — estável e programável — e decidir o modelo barato depois de testar dois candidatos.
10. **Primeiro passo custa quase zero:** rodar o Frigate no computador que vocês já têm, com as câmeras que vocês já têm, e medir CPU por câmera e alarmes falsos por noite durante uma semana.

---

## 1. Pontos fortes

**Receita recorrente sobre um equipamento que o cliente já pagou.** O cliente não precisa trocar câmera nem gravador. Isso baixa a barreira de entrada e é exatamente o argumento de venda de quem já atua nesse mercado.

**Arquitetura "de dentro para fora".** O gateway abre a conexão para a nuvem. Isso resolve sem esforço dois problemas brasileiros muito comuns: provedores com CGNAT (o cliente não tem IP público) e clientes que não sabem — ou não querem — abrir portas no roteador.

**Vídeo não passa pela API.** A separação proposta no briefing (vídeo direto para o motor de IA; API só com cadastro, eventos e status) é a decisão certa e evita o erro mais caro desse tipo de sistema.

**Pilha de software 100% aberta e conhecida.** WireGuard, PostgreSQL, FastAPI, Next.js e Docker têm licenças permissivas, muita documentação e muitos exemplos — o que é ótimo para desenvolver com ajuda de IA.

**Começar pequeno e validar antes de investir.** É a atitude correta. Este documento inteiro é organizado em torno disso.

---

## 2. As cinco dificuldades principais (em ordem de gravidade)

### 2.1 Regulação: pode ser que precisemos de autorização da Polícia Federal

O Estatuto da Segurança Privada (Lei 14.967/2024) e o Decreto 13.012, de 09/06/2026, dizem que **empresas de monitoramento de sistemas eletrônicos de segurança dependem de autorização prévia da Polícia Federal** **[confirmado — texto do decreto, consultado em 09/12/2026]**, com renovação periódica.

A pergunta que um advogado precisa responder é: *um software que analisa vídeo e manda alerta para o próprio cliente, sem central humana e sem resposta armada, é "monitoramento de sistema eletrônico de segurança"?* Existem dois caminhos:

- **Se for:** precisamos da autorização (custo, prazo e exigências a levantar) **ou** de um parceiro que já tenha.
- **Se não for:** ainda assim o nosso site, contrato e anúncios precisam falar como *software de análise de vídeo*, e não como *empresa de monitoramento 24 horas*. A palavra usada no marketing pode mudar o enquadramento.

O próprio nome do projeto ("empresa de monitoramento") já puxa para o lado regulado. **Este é o item número 1 da lista de validação.** Detalhes em [06-riscos-licencas-e-juridico.md](06-riscos-licencas-e-juridico.md).

### 2.2 O custo de processamento por câmera ainda é desconhecido — e é ele que decide o preço

O briefing está certo em não assumir que um servidor barato aguenta várias câmeras. As referências públicas mais próximas:

- Um teste publicado com aceleração por GPU integrada Intel mediu **0,57 vCPU para 1 câmera e 1,04 vCPU para 8 câmeras** a 720p e 5 quadros por segundo **[anúncio/blog técnico]**. Mas esse teste tinha decodificação de vídeo por hardware — **coisa que um VPS comum não tem**.
- Sem decodificação por hardware, decodificar vídeo vira o maior custo: um teste relatou ~12% de um núcleo por câmera 1080p decodificada na CPU contra ~1,7% com a GPU fazendo o trabalho **[blog técnico]**.

Conclusão: o número de câmeras por servidor pode variar de 8 a 30 num VPS de 4 núcleos dependendo de resolução, quadros por segundo, movimento na cena e qualidade do servidor. **Isso é uma hipótese, não um dado.** O teste de bancada em [laboratorio/](../laboratorio/README.md) existe para transformar isso em número.

### 2.3 Alarmes falsos são o que faz o cliente cancelar

Detectar "pessoa" é um problema resolvido. Detectar "pessoa onde não devia, na hora errada, sem acordar o cliente por causa de uma mariposa no infravermelho" é o produto inteiro. As causas clássicas:

- insetos e teias na frente da lente com infravermelho ligado;
- faróis de carro, sombras de árvore, chuva;
- imagem noturna em preto e branco, com menos detalhes;
- pessoas na calçada que aparecem no fundo da cena;
- a câmera do DVR com qualidade de subfluxo muito baixa.

O que resolve: zonas desenhadas sobre a imagem, tamanho mínimo do objeto, confirmação em vários quadros seguidos, horário armado e — se necessário — uma segunda verificação por um modelo mais pesado só quando o primeiro disparar. **Meta sugerida para o piloto:** no máximo 1 alarme falso por câmera por semana, e 19 de cada 20 invasões encenadas detectadas.

### 2.4 Algumas ocorrências prometidas são muito mais difíceis do que parecem

| Ocorrência do briefing | Dificuldade | Recomendação |
|---|---|---|
| Pessoa em área restrita | Baixa | **MVP** |
| Ocorrência fora do horário permitido | Baixa | **MVP** |
| Invasão (pessoa entrando por zona/linha) | Baixa a média | **MVP** |
| Câmera desligada, tampada ou sem sinal | Baixa | **MVP** — muito valorizado e quase de graça |
| Veículo parado em local proibido | Média | Fase 2 |
| Movimentação suspeita (rondar, ficar parado muito tempo) | Média a alta | Fase 2 — "tempo parado na zona" é viável |
| Possível furto (pegar e esconder mercadoria) | **Muito alta** | Não prometer. Exige câmera bem posicionada, modelo treinado e tem muito erro |
| Cliente sai da loja sem comprar | **Muito alta** e sensível | Não prometer. Exige rastrear pessoas entre câmeras e cruzar com o caixa; risco de LGPD |

Vender o que não entrega bem gera cancelamento e reclamação. O MVP deve prometer poucas coisas e acertar sempre.

### 2.5 Concorrência e preço de referência

Preços publicados encontrados em 09/12/2026 **[anúncio]**:

| Oferta | Preço | O que entrega |
|---|---|---|
| Viptech Brain | R$ 69,90 por câmera/mês (básico) | IA para câmeras existentes, com aplicativo |
| Central Vision | R$ 129 (1 câmera), R$ 270 (3), R$ 389 (5) | IA + central humana |
| Intelbras (app Mibo) | R$ 29,90 por câmera/mês | IA que descreve a cena, só para câmeras da marca |
| Vigi Câmeras | a partir de R$ 29,90/mês | Câmera em comodato + gravação na nuvem |
| Vivo (automonitoramento) | R$ 19,90 a R$ 39,90/mês | Câmera + app, para cliente Vivo Fibra |

Leitura: **R$ 100 por 1–2 câmeras (R$ 50–100 por câmera) está dentro do mercado**, mas o residencial tem alternativas muito mais baratas. O comércio pequeno, com DVR já instalado e medo de arrombamento à noite, é o público onde a proposta "sem trocar nada" vale mais.

---

## 3. Fragilidades na arquitetura proposta

A cadeia do briefing — **câmeras → gateway → VPN → nuvem → motor de IA → API → painel** — está certa no desenho geral. Os problemas estão nos detalhes que só aparecem na casa do cliente.

### 3.1 Todo cliente usa a mesma faixa de IP

Quase toda rede doméstica brasileira é `192.168.0.x` ou `192.168.1.x`. Se o servidor tentar falar com `192.168.1.108`, ele não sabe se é a câmera do cliente A ou do cliente B.

**Solução:** cada gateway "traduz" a rede do cliente para uma faixa única nossa. Exemplo: a rede `192.168.1.0/24` do cliente 37 aparece para o servidor como `10.101.37.0/24`. O MikroTik faz isso com uma regra chamada *netmap*; o OpenWrt também. Detalhes em [02-arquitetura.md](02-arquitetura.md).

**Alternativa ainda mais simples:** o gateway vira um "repetidor" de vídeo (programa como `go2rtc` ou `MediaMTX`) e o servidor só fala com o próprio gateway. Exige um gateway com Linux (OpenWrt ou placa pequena), não funciona no RouterOS de um hEX comum.

### 3.2 As câmeras não sabem responder pelo gateway

O gateway **não é** o roteador principal da casa — ele é só mais um aparelho ligado na rede. Quando o servidor pede vídeo a uma câmera, ela responde para o roteador da operadora, que não sabe nada da VPN, e a resposta se perde.

**Solução:** o gateway "assina" os pedidos com o próprio IP local (*masquerade*). Assim a câmera responde ao gateway, que devolve pela VPN. É uma linha de configuração, mas sem ela nada funciona.

### 3.3 O IP das câmeras muda sozinho

Câmeras e DVRs em DHCP trocam de IP depois de queda de energia. O endereço cadastrado para de funcionar.

**Solução:** o gateway procura as câmeras periodicamente pelo endereço físico (MAC) e pelo protocolo ONVIF, e avisa a API quando um IP muda. A API atualiza a configuração sozinha. Recomendar ao cliente, no assistente de instalação, reservar IP no roteador é bom, mas não dá para depender disso.

### 3.4 Gravar vídeo na nuvem custa banda demais

Se o motor de IA também gravar o fluxo principal (1080p ou 4MP), cada câmera manda 2 a 4 Mbps sem parar — de 650 GB a 1,3 TB por mês por câmera. Isso quebra a internet do cliente e a nossa.

**Solução:** analisar o **subfluxo** (640×360 ou 704×480, 5 quadros por segundo, ~0,3–0,5 Mbps) e, quando houver ocorrência, buscar **uma foto em alta resolução** direto da câmera e um **clipe curto do subfluxo**. O DVR do cliente continua sendo o gravador oficial; nós guardamos só a prova do alerta.

Mesmo assim, o subfluxo contínuo soma **~120 GB por câmera por mês** **[estimativa: 384 kbps × 30 dias]**. Com 1.000 câmeras são ~120 TB/mês e ~400 Mbps chegando o tempo todo. Muitos VPS baratos limitam a porta (um fornecedor popular anuncia 200 Mbit/s **[anúncio]**). A banda tem que entrar na conta de quantas câmeras cabem por servidor.

### 3.5 Um gateway invadido não pode virar porta para outros clientes

Se alguém abrir o gateway de um cliente, não pode chegar ao gateway de outro.

**Solução:** no servidor de VPN, bloquear tráfego entre gateways (cada um só fala com o servidor). E no gateway, liberar a VPN apenas para os IPs e portas das câmeras daquele cliente — nada de acesso livre à rede da casa. Isso também é argumento de privacidade para a LGPD.

### 3.6 Um servidor só é bom para começar e ruim para crescer

Começar com um servidor só é certo para o protótipo. Mas o motor de IA é o único componente que cresce com o número de câmeras, e quando ele trava, leva junto a API, o banco e a VPN. **A primeira separação deve ser o processamento de vídeo**, não a API. Detalhes na seção 5.

---

## 4. Melhorias que sugerimos

### 4.1 Produto

- **Começar por comércio fora do horário**, com promessa simples: "seu comércio fechado, alguém entrou, você recebe a foto em segundos".
- **Alerta de câmera caiu/tampada** como recurso de todos os planos — custo quase zero e muito valorizado.
- **Cobrança por câmera com mínimo**, e não por cliente. Exemplo de teste de preço: R$ 49–69 por câmera, mínimo de 2. Facilita vender para quem tem 8 câmeras sem perder dinheiro com quem tem 1.

### 4.2 Canal de venda — uma alternativa estratégica que vale estudar

**Vender para instaladores e centrais de monitoramento, e não só para o cliente final.** Instaladores de CFTV e empresas de alarme já têm milhares de clientes com DVR, já vão à casa deles, já têm a confiança deles — e algumas já têm a autorização da Polícia Federal. Para eles, nosso sistema seria um produto a mais para vender.

Vantagens: custo de aquisição de cliente muito menor, nenhum problema de instalação (o instalador resolve), e o risco regulatório pode ficar com quem já é autorizado. Desvantagem: margem menor por câmera. **Recomendação:** conversar com 3 instaladores durante a validação, em paralelo às conversas com comerciantes.

### 4.3 Técnica

- **SmartGuard como base do produto e Frigate (MIT) como referência de medição** (proposta, aguardando o "de acordo" em [pendencias.md](pendencias.md)). Antes, o SmartGuard precisa trocar o modelo AGPL, passar a ler o subfluxo, ganhar um filtro de movimento antes da IA e corrigir os pontos de segurança de [06](06-riscos-licencas-e-juridico.md), seção 4.1. O Frigate segue como plano B: recebe RTSP, detecta só quando há movimento, tem zonas, foto e clipe da ocorrência, e publica eventos por API. Detalhes em [04-ia-e-processamento.md](04-ia-e-processamento.md), seção 1.
- **Evitar o YOLO da Ultralytics** num produto pago (AGPL-3.0). Preferir modelos com licença Apache 2.0 (D-FINE, RF-DETR nos tamanhos menores, MobileNet-SSD).
- **Notificações por Telegram e push no navegador/celular** (grátis). WhatsApp custa ~R$ 0,035 por alerta **[anúncio — tabela de 2026 citada por vários revendedores]**; com 20 alertas por dia são ~R$ 21 por câmera por mês. Usar WhatsApp só para resumo diário ou alertas críticos.
- **Um único sistema web** com duas áreas (administração e cliente), em vez de dois painéis separados. Metade do código para manter.

---

## 5. Um servidor só no começo? Sim, com limites

| Fase | Câmeras | Estrutura | Por quê |
|---|---|---|---|
| Bancada | 1–4 (as nossas) | Computador de vocês | Custo zero, medir de verdade |
| Piloto | até ~10–20 | **1 VPS** com tudo (VPN, IA, API, banco, painel) | Simplicidade. Backup diário fora do servidor |
| Primeiros clientes pagantes | 20–100 | 1 VPS pequeno (VPN + API + banco + painel) + 1 a 3 servidores **só de vídeo** | O vídeo é o que cresce e o que trava |
| Crescimento | 100–1.000 | Vários servidores de vídeo (CPU ou GPU), banco com réplica, armazenamento de objetos | Cada peça escala sozinha |

A regra que permite começar com um servidor e separar depois sem reescrever nada: **desde o primeiro dia, cada parte roda no seu próprio container Docker e conversa com as outras por endereço de rede**, nunca por arquivo compartilhado.

---

## 6. Custos estimados (resumo)

Detalhamento completo, premissas e fórmulas em [05-custos-e-viabilidade.md](05-custos-e-viabilidade.md).

**Investimento inicial para o piloto** — de R$ 0 a ~R$ 900, conforme os gateways comprados:

| Item | Valor |
|---|---:|
| Bancada (computadores e câmeras próprios) | R$ 0 |
| 1 gateway MikroTik hEX seminovo para teste | ~R$ 260 **[valor do briefing]** |
| 1 roteador OpenWrt barato para comparar | ~R$ 150–220 **[anúncio]** |
| VPS do piloto (3 meses) | ~R$ 240–300 **[anúncio: 4 vCPU/8 GB a R$ 77–100/mês]** |
| Domínio (1 ano) | ~R$ 40–60 **[estimativa]** |
| **Parecer jurídico** | **a cotar — não pular** |

**Custo operacional por câmera, por mês** **[hipótese até o teste de bancada]**:

| Cenário | Servidores alugados, de 50 a 1.000 câmeras* |
|---|---:|
| Otimista (0,15 vCPU por câmera) | R$ 5–7 |
| Médio (0,25 vCPU por câmera) | R$ 8,50–11 |
| Pessimista (0,50 vCPU por câmera) | R$ 15–18 |

\* Processamento + armazenamento + rateio da estrutura fixa, com notificações grátis (Telegram/push). Com só 10 câmeras, o mínimo de um servidor pesa: R$ 11–20. Com PCs próprios no escritório, o médio cai para ~R$ 4,60–5,50. Não inclui impostos, taxa de cobrança, suporte nem gateway — esses entram na conta por cliente do documento 05.

---

## 7. As primeiras etapas

Em ordem. As três primeiras custam quase nada e respondem às perguntas que podem matar o projeto.

1. ~~Mandar o link ou o código do SmartGuard.~~ **Feito em 09/12/2026.** O código foi auditado ([04](04-ia-e-processamento.md), seção 1). Agora falta decidir as propostas de [pendencias.md](pendencias.md): troca do YOLO, Spring Boot como API, só o modo nuvem e correções de segurança.
2. **Marcar uma consulta com advogado** sobre o Estatuto da Segurança Privada e a LGPD. Levar as perguntas de [06-riscos-licencas-e-juridico.md](06-riscos-licencas-e-juridico.md).
3. **Teste de bancada (1 semana, R$ 0):** Frigate no computador de vocês, com as câmeras que vocês têm. Medir CPU por câmera, banda e alarmes falsos por noite. Roteiro pronto em [laboratorio/README.md](../laboratorio/README.md).
4. **Conversar com 10 comerciantes e 3 instaladores** antes de escrever o sistema. Roteiro de perguntas em [07-mvp-validacao-e-cronograma.md](07-mvp-validacao-e-cronograma.md).
5. **Teste de gateway (2 semanas, ~R$ 260–500):** um MikroTik hEX e um roteador OpenWrt barato, VPN até um VPS, testes de queda de energia e internet.
6. **Só então** construir o MVP: API, banco, painel e alertas. Plano em [07-mvp-validacao-e-cronograma.md](07-mvp-validacao-e-cronograma.md).

O que precisamos de vocês está em [pendencias.md](pendencias.md).

# Pendências

> O que está travando o próximo passo. Atualize marcando `[x]` e anotando a data.

## Precisamos de vocês

- [x] **Link, código ou documentação do SmartGuard.** *(09/12/2026: é o projeto do Gustavo, https://github.com/g-nat4n/Sistena-de-seguran-a. Análise em [04](04-ia-e-processamento.md), seção 1, e segurança em [06](06-riscos-licencas-e-juridico.md), seção 4.1.)*
- [ ] **Gustavo: trocar o modelo de IA.** O SmartGuard usa YOLOv8 da Ultralytics (AGPL-3.0). Trocar por um modelo Apache 2.0 (YOLOX nano/tiny, RF-DETR Nano/Small, ou D-FINE só com pesos COCO — os pesos Objects365 não são liberados para uso comercial) mantendo a interface do `person_detector.py`, ou decidir comprar a licença Enterprise. Sem isso, nada de cliente pagante.
- [ ] **Gustavo: corrigir os 8 pontos de segurança** de [06](06-riscos-licencas-e-juridico.md), seção 4.1. Prioridade: serviço de visão público (fotos ao vivo e evidências sem login), webhook de cobrança sem assinatura e segredos com valor padrão.
- [ ] **Gustavo: subfluxo e filtro de movimento.** Usar `subtype=1` como padrão e só rodar a IA quando houver movimento ([04](04-ia-e-processamento.md), seção 4).
- [ ] **Gustavo: gateway offline.** Hoje o status do gateway nunca volta para "offline". Marcar offline quando passar de 3 minutos sem contato ([02](02-arquitetura.md), seção 4.2).
- [ ] **Gustavo: trocar "Central de Alertas"** por "Alertas" ou "Ocorrências" e rever o rótulo "Possível ocultação de mercadoria" ([06](06-riscos-licencas-e-juridico.md), seção 4.2).
- [ ] **Sócios: propriedade do código.** O repositório não tem licença. Registrar no contrato de sócios que o código pertence à empresa (cessão de propriedade intelectual).
- [ ] **Sócios: preços.** Os planos gravados no SmartGuard (R$ 100 com 2 câmeras, R$ 299 com 8, R$ 899 com 32) diferem das hipóteses de [05](05-custos-e-viabilidade.md), seção 7. Escolher uma fonte só.
- [ ] **Advogado:** marcar consulta com as perguntas de [06](06-riscos-licencas-e-juridico.md), seção 1.
- [ ] **Contador:** confirmar CNAE e anexo do Simples Nacional (6% a 15,5% muda muito a margem — [05](05-custos-e-viabilidade.md), seção 4).
- [ ] **Câmeras de teste:** marca, modelo e se é DVR, NVR ou câmera IP. Confirmar que o subfluxo pode ser configurado em H.264 / 5 q/s.
- [ ] **Computador de teste:** qual vai rodar o laboratório (processador e memória). Instalar o Docker Desktop.
- [ ] **Quem são os 10 comerciantes e os 3 instaladores** das conversas de validação.
- [ ] **Decisão de público inicial:** comércio fora do horário (recomendado) ou residencial.

## Precisamos confirmar (pesquisa)

- [ ] Medir no laboratório o **SmartGuard e o Frigate lado a lado** nas mesmas câmeras: CPU por câmera, banda e alarmes falsos.
- [ ] Licença de um **modelo de pose** com licença permissiva para substituir o `yolov8n-pose` (comportamentos). *(09/12/2026: candidato encontrado, ainda sem teste: o RF-DETR Keypoint, em preview, é Apache 2.0 segundo o README oficial **[confirmado]**. Por ser preview, não dá para fechar ainda.)*

- [x] Texto oficial do Decreto 13.012/2026: requisitos da autorização da PF. *(09/12/2026, lido no Planalto até o art. 32 **[confirmado]**:*
  - *Art. 3º, VI: "monitoramento de sistemas eletrônicos de segurança" é o "serviço de monitoramento remoto de imóveis urbanos ou rurais, públicos ou privados".*
  - *Art. 18: empresas de monitoramento dependem de autorização prévia da PF. Precisam de no mínimo 2 supervisores, 4 técnicos externos e 4 operadores registrados na PF, 2 veículos se houver atividade externa e certificado de segurança das instalações (art. 19, renovado a cada 5 anos).*
  - *Art. 10: integralização de capital, seguro de vida em grupo e, pelo art. 9º, provisão financeira ou seguro-garantia.*
  - ***O decreto não trata expressamente** de software que só manda alerta ao próprio cliente, sem central nem operador. Não há exceção escrita, então a resposta continua com o advogado.*
  - *A conferir no texto literal, porque só vieram por resumo **[hipótese]**: art. 35, VI ("softwares e servidores" entre os equipamentos) e art. 64 (multa de R$ 10 mil a R$ 30 mil por monitoramento clandestino).)*
- [ ] Homologação Anatel dos candidatos a gateway (hEX RB750Gr3, Xiaomi 4A Gigabit, Cudy WR3000) no sistema de consulta da Anatel. *(09/12/2026: a busca na web não achou o certificado de nenhum dos três. Isso **não prova** que não existam. Consultar direto no SCH/Mosaico da Anatel, pelo modelo, antes de comprar em volume.)*
- [x] Revisão de hardware do Xiaomi 4A Gigabit vendido hoje e se o OpenWrt suporta. *(09/12/2026: as revisões v1 e v2 (MediaTek) têm suporte. A **v3** (rede Wi-Fi começando com "rd05", chip Realtek) **não tem** e, segundo o wiki do OpenWrt, é a que a Xiaomi está vendendo **[confirmado]**. Comprar um aparelho novo não garante revisão compatível: descartar o modelo ou só comprar com a revisão conferida.)*
- [x] Memória do Cudy WR3000 e suporte oficial do OpenWrt. *(09/12/2026: a **v1** tem MT7981, 256 MB de RAM e 16 MB de flash, com suporte oficial desde o OpenWrt 23.05 **[confirmado]**, pelo commit do OpenWrt. Para a **v2**, a própria Cudy diz que "não há firmware OpenWrt agora" **[confirmado]**, e o TechInfoDepot diz o contrário. Conferir a etiqueta antes de comprar. Os 16 MB de flash limitam os pacotes extras.)*
- [x] Licenças de YOLOX, MobileNet-SSD e da tabela atual do RF-DETR nos repositórios oficiais. *(09/12/2026, lidas nos arquivos LICENSE e README oficiais:*
  - *YOLOX (Megvii): Apache 2.0 **[confirmado]**. Exporta para ONNX e OpenVINO pelo próprio repositório.*
  - *RT-DETR (lyuwenyu): Apache 2.0 **[confirmado]**.*
  - *RF-DETR: **Nano, Small, Medium e Large de detecção são Apache 2.0**. Atto, Femto, Pico, XL e 2XL são PML 1.0 da Roboflow, e uso comercial fora da plataforma deles exige o plano Enterprise **[confirmado]**.*
  - *D-FINE: o código é Apache 2.0, mas os pesos pré-treinados no Objects365 (`*_obj365`, `*_obj2coco`) "não devem ser considerados liberados para uso comercial" **[confirmado]**. Usar só os pesos treinados no COCO.*
  - *MobileNet-SSD: o repositório tensorflow/models é Apache 2.0 **[confirmado]**. A licença do arquivo de pesos que o Frigate distribui não foi encontrada **[hipótese]**.*
  - *Atenção: para OpenVINO, a documentação do Frigate recomenda exportar o **YOLOv9 do WongKinYiu, que é GPL-3.0** (dado de agregadores **[anúncio]**). Existe uma reimplementação MIT do mesmo autor (MultimediaTechLab/YOLO, **[confirmado]** pelo LICENSE), mas a licença dos pesos dela não foi conferida **[hipótese]**.)*
- [ ] Se a versão atual do Frigate aplica mudanças de câmera sem reiniciar. *(Não pesquisado em 09/12/2026. Pesa menos agora, porque o SmartGuard já adiciona e remove câmera por API.)*
- [ ] Preço de mini PC Intel N100 no Brasil (processamento no cliente). *(Não pesquisado em 09/12/2026.)*
- [ ] Tabela oficial da Meta para WhatsApp (utilidade) e tarifa do Pix Automático no Asaas. *(09/12/2026, parcial:*
  - *WhatsApp: a Meta publica a tabela do Brasil em reais, num CSV "BRL list rates" com vigência a partir de 01/07/2026, e revisa a cada trimestre. O link do CSV não foi aberto, então o **valor oficial continua em aberto**. Ferramentas de terceiros citam a mensagem de utilidade a **cerca de R$ 0,035 a R$ 0,04** **[anúncio]**.*
  - *Importante, conforme a documentação da Meta **[confirmado]**: desde 01/10/2026 a mensagem de utilidade **voltou a ser cobrada mesmo dentro da janela de 24 h**. Cada alerta por WhatsApp custa.*
  - *Asaas: o Pix Automático **não tem custo adicional**; segue a tarifa de recebimento Pix do plano **[anúncio]**, pelo blog do Asaas.*
  - *A tarifa de Pix diverge entre duas páginas do próprio Asaas: R$ 1,08 por cobrança nos 3 primeiros meses e R$ 2,15 depois (página do Pix), ou R$ 0,99 (página de preços) **[anúncio]**. Confirmar na conta antes de usar na planilha.)*
- [x] Se a camada gratuita da Oracle (Ampere A1) ainda serve para testes. *(09/12/2026: a cota caiu de 4 OCPU e 24 GB para **2 OCPU e 12 GB** (1.500 OCPU-hora e 9.000 GB-hora por mês) **[anúncio]**, segundo InfoQ e Linuxiac. A Oracle não fez anúncio oficial, e há relatos de instâncias desativadas até serem redimensionadas. Ainda serve para testar API, banco e hub WireGuard. **Não serve** para medir capacidade de IA: é ARM, diferente do VPS x86 da premissa do [05](05-custos-e-viabilidade.md).)*

## Decisões propostas (aguardando o "de acordo" de vocês)

Quando confirmarem, mudem o título da linha para "decidido" e anotem a data.

| Data | Proposta | Por quê |
|---|---|---|
| 09/12/2026 | Frigate é a base de comparação (e plano B) do motor de IA | MIT, maduro, faz o que o briefing pede ao SmartGuard |
| 09/12/2026 | Não usar YOLO da Ultralytics sem licença Enterprise | AGPL-3.0 incompatível com SaaS fechado |
| 09/12/2026 | Vídeo analisado é sempre o subfluxo; o DVR do cliente continua sendo o gravador | Banda e custo |
| 09/12/2026 | **SmartGuard é a base do produto; o Frigate vira referência de medição e plano B** | O SmartGuard já tem painel, comportamentos, notificações e cadastro de câmera sem reinício; falta trocar o modelo e fechar a segurança |
| 09/12/2026 | Manter a API em **Spring Boot** (a do SmartGuard) em vez de reescrever em FastAPI | Já existe e funciona; reescrever custa semanas. O Python fica só no serviço de visão |
| 09/12/2026 | Abandonar o modo "instalado no computador da loja" para clientes novos; vender só o modo nuvem com gateway | Requisito do briefing: não usar o computador do cliente |
| 09/12/2026 | Acesso às câmeras pelo **gateway WireGuard** (docs/02), não pelo Tailscale | Tailscale exige instalar programa num aparelho do cliente e depende de serviço de terceiros |
| 09/12/2026 | PostgreSQL com `cliente_id` e Row Level Security em toda tabela de cliente (não SQLite) no modo nuvem | Isolamento entre clientes garantido pelo banco |
| 09/12/2026 | Modelo de pessoa no lugar do YOLOv8: **YOLOX (nano ou tiny)** como primeira opção em CPU, **RF-DETR Nano ou Small** como alternativa, decidindo pelo Teste 5 do laboratório. **Não** usar o YOLOv9 que o Frigate sugere (GPL-3.0) nem pesos do D-FINE treinados no Objects365 | Todos Apache 2.0 conferidos nos repositórios oficiais. O YOLOX exporta oficialmente para ONNX e OpenVINO, o que ajuda na CPU. O desempenho em CPU de cada um é **[hipótese]** até medir |

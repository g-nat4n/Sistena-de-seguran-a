# Monitoramento inteligente de câmeras com IA

Estudo e protótipo de um serviço por assinatura que coloca inteligência artificial nas câmeras que o cliente já tem — residências, comércios, empresas e condomínios, em todo o Brasil — sem visita técnica e sem usar o computador do cliente.

**Fase atual:** validação (Fase 0). Nada foi comprado nem contratado ainda.

---

## Por onde começar

1. **[docs/01-analise-critica.md](docs/01-analise-critica.md)** — a leitura principal: pontos fortes, dificuldades, melhorias, custos e primeiros passos. As 10 primeiras linhas resumem tudo.
2. **[docs/pendencias.md](docs/pendencias.md)** — o que está travando e o que precisamos de vocês.
3. **[laboratorio/README.md](laboratorio/README.md)** — o primeiro teste prático, a custo zero.
4. **[prototipo/painel-maquete/index.html](prototipo/painel-maquete/index.html)** — maquete clicável do painel (administração e área do cliente). Abre direto no navegador, com dados fictícios.

## Mapa da pasta

```
docs/
  00-briefing-original.md         o pedido original, sem alterações
  01-analise-critica.md           visão geral e recomendações
  02-arquitetura.md               como as peças conversam (fluxos, endereços, segurança)
  03-gateway.md                   opções de gateway, preços e instalação automática
  04-ia-e-processamento.md        SmartGuard, Frigate, modelos, CPU × GPU, como gastar menos
  05-custos-e-viabilidade.md      custos por escala, conta por cliente, retorno do gateway
  06-riscos-licencas-e-juridico.md  PF, LGPD, Anatel, licenças e matriz de riscos
  07-mvp-validacao-e-cronograma.md  o que validar, o MVP e o cronograma
  pendencias.md                   o que falta decidir ou confirmar
  fontes.md                       links de tudo o que foi pesquisado
laboratorio/
  README.md                       roteiro dos testes de bancada e de gateway
  frigate/                        Frigate pronto para rodar com Docker
  medir.py                        mede CPU e internet por câmera
  resultados/RESULTADOS.md        onde anotar os números
prototipo/
  banco/schema.sql                esboço do banco de dados do MVP
  painel-maquete/index.html       maquete clicável do painel, abre direto no navegador, dados fictícios
  backlog-integracao.md           tarefas para o repositório do SmartGuard (código do Gustavo)
  gateway/                        modelos RouterOS e OpenWrt + gerar.py (NÃO testados: dependem do Teste 4)
  calculadora/index.html          calculadora de viabilidade com as premissas e fórmulas do docs/05
```

## Como ler os números

| Marca | Significado |
|---|---|
| **[confirmado]** | Fonte oficial ou documentação do fornecedor, na data indicada |
| **[anúncio]** | Preço de loja ou marketplace — ordem de grandeza |
| **[estimativa]** | Conta nossa, com as premissas escritas |
| **[hipótese]** | Só vale depois de um teste nosso |

Pesquisas feitas em 09/12/2026. Preços mudam: reconfirme antes de comprar.

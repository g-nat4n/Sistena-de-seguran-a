# 05 — Custos e viabilidade financeira

> Responde aos itens 8, 9, 19 e 20 do briefing. Escrito em 09/12/2026.
> **Todos os custos de processamento abaixo são hipóteses** até o teste de bancada ([laboratorio/](../laboratorio/README.md)). Quando o teste sair, troque a premissa "vCPU por câmera" e refaça as contas — as fórmulas estão escritas para isso.

---

## 1. Os quatro tipos de custo

| Tipo | O que é | Exemplos |
|---|---|---|
| **Investimento inicial** | Paga uma vez, antes de faturar | Gateways do piloto, parecer jurídico, domínio, abertura de empresa |
| **Custo fixo** | Paga todo mês, com 1 ou com 100 clientes | Servidor da API/banco, backup, contador, ferramentas |
| **Custo variável por câmera** | Cresce com cada câmera | Processamento de vídeo, armazenamento de fotos/clipes, banda |
| **Despesa por cliente** | Cresce com cada cliente, independente de câmeras | Gateway, frete, taxa de cobrança, impostos, suporte, notificações |

---

## 2. Premissas

| Premissa | Valor usado | Origem |
|---|---|---|
| vCPU por câmera (subfluxo, 5 q/s, sem decodificação por hardware) | **0,15 / 0,25 / 0,50** (otimista / médio / pessimista) | **[hipótese]** — a medir |
| VPS de vídeo | 4 vCPU / 8 GB por **R$ 90** (3 vCPU úteis) | **[anúncio]** R$ 77–100 |
| Servidor GPU | **R$ 1.140** (€ 184), 80 / 150 / 250 câmeras | **[confirmado]** preço; capacidade **[hipótese]** |
| Banda por câmera | ~0,4 Mbps ≈ 120 GB/mês | **[estimativa]** |
| Armazenamento | ~1,1 GB por câmera (fotos + clipes, 30 dias) a ~R$ 38/TB | **[estimativa]**; preço B2 **[anúncio]** |
| Base fixa (API, banco, hub VPN, painel, domínio, backup) | R$ 85 até 100 câmeras; R$ 300 com 500; R$ 500 com 1.000 | **[estimativa]** |
| Câmbio | US$ 1 = R$ 5,50; € 1 = R$ 6,20 | **[estimativa]** |

> **Atenção, SmartGuard (código de 09/12/2026):** a premissa de vCPU acima supõe subfluxo a 5 q/s com filtro de movimento. O SmartGuard **como está hoje** lê o **fluxo principal** por padrão e decodifica todos os quadros, mesmo rodando a IA em só 1 de cada 4. Também não tem filtro de movimento antes da IA ([04](04-ia-e-processamento.md), seção 1). Nesse modo, o custo por câmera deve ficar **acima** do cenário pessimista **[hipótese — sem número medido]**. Não use estas tabelas para o SmartGuard antes de duas coisas: ele passar a ler o subfluxo, e o teste de bancada medir os dois motores lado a lado.

---

## 3. Custo operacional por escala (itens 8 e 9)

### 3.1 Cenário médio (0,25 vCPU por câmera)

| Câmeras | Estrutura | Fixo | Vídeo | Arquivos | **Total/mês** | **Por câmera** |
|---:|---|---:|---:|---:|---:|---:|
| 10 | 1 VPS com tudo + domínio + backup | R$ 20 | R$ 90 | ~R$ 0 | **R$ 110** | **R$ 11,00** |
| 50 | VPS base + 5 VPS de vídeo | R$ 85 | R$ 450 | R$ 2 | **R$ 537** | **R$ 10,74** |
| 100 | VPS base + 9 VPS de vídeo | R$ 85 | R$ 810 | R$ 4 | **R$ 899** | **R$ 8,99** |
| 500 | Base reforçada + 4 servidores GPU | R$ 300 | R$ 4.560 | R$ 21 | **R$ 4.881** | **R$ 9,76** |
| 1.000 | Base reforçada + 7 servidores GPU | R$ 500 | R$ 7.980 | R$ 42 | **R$ 8.522** | **R$ 8,52** |

Com 10 câmeras o VPS único fica no limite (2,5 vCPU de vídeo + ~1 vCPU de API e banco, em 4).

### 3.2 Os três cenários lado a lado (custo por câmera por mês)

| Câmeras | Otimista (0,15) | Médio (0,25) | Pessimista (0,50) |
|---:|---:|---:|---:|
| 10 | R$ 11,00¹ | R$ 11,00 | R$ 20,00 |
| 50 | R$ 7,14 | R$ 10,74 | R$ 17,94 |
| 100 | R$ 5,39 | R$ 8,99 | R$ 16,19 |
| 500 | R$ 5,20 | R$ 9,76 | R$ 16,60 |
| 1.000 | R$ 5,10 | R$ 8,52 | R$ 15,36 |

¹ Com 10 câmeras o mínimo de um servidor pesa mais que a eficiência.

### 3.3 O que a tabela ensina

- **Alugar servidor quase não tem ganho de escala:** o custo por câmera fica entre R$ 8,50 e R$ 11 de 10 a 1.000 câmeras no cenário médio, porque o processamento domina tudo. Quem decide o custo é **a eficiência por câmera**, não o volume.
- **O ganho de escala real vem de três lugares:** decodificação por hardware (GPU ou Intel Quick Sync), hardware próprio, e processar no cliente quando ele tem muitas câmeras.
- **Alternativa com PC próprio** (i5 usado com Quick Sync, ~25 câmeras cada **[hipótese]**, R$ 93/mês entre parcela de 24 meses e energia):

| Câmeras | Estrutura | Total/mês | Por câmera |
|---:|---|---:|---:|
| 50 | VPS base + 2 PCs próprios | ~R$ 273 | **~R$ 5,46** |
| 100 | VPS base + 4 PCs próprios | ~R$ 461 | **~R$ 4,61** |

  Mais barato, porém depende da energia e da internet do escritório (nobreak obrigatório) e de alguém para cuidar do hardware.

### 3.4 Fórmulas (para refazer quando o teste sair)

```
câmeras_por_VPS      = vCPU_úteis ÷ vCPU_por_câmera
VPS_de_vídeo         = arredondar_para_cima(câmeras ÷ câmeras_por_VPS)
custo_total_mês      = base_fixa + VPS_de_vídeo × preço_VPS + câmeras × 1,1 GB × preço_GB
custo_por_câmera     = custo_total_mês ÷ câmeras
```

---

## 4. A mensalidade residencial de R$ 100 se paga? (item 20)

Cliente residencial com **2 câmeras**, pagando R$ 100/mês.

| Linha | Otimista | Médio | Pessimista | Observação |
|---|---:|---:|---:|---|
| **Receita** | **100,00** | **100,00** | **100,00** | |
| Impostos | −6,00 | −6,00 | −15,50 | Simples Nacional: 6% (Anexo III) a 15,5% (Anexo V), conforme atividade e folha — **confirmar com contador** |
| Taxa de cobrança | −2,00 | −3,00 | −3,50 | Pix ~R$ 1,99; cartão ~2,99% + R$ 0,49 **[anúncio — Asaas]** |
| Inadimplência | −3,00 | −5,00 | −8,00 | 3% / 5% / 8% |
| Servidor (2 câmeras) | −10,00 | −18,00 | −34,00 | R$ 5 / 9 / 17 por câmera (seção 3) |
| Notificações | 0,00 | 0,00 | −10,50 | Telegram/push grátis; pessimista = 10 alertas/dia por WhatsApp a R$ 0,035 |
| Suporte | −7,00 | −10,00 | −20,00 | 10 / 15 / 30 min por mês a R$ 40/h **[estimativa]** |
| **Margem antes do gateway** | **72,00** | **58,00** | **8,50** | |
| Gateway (parcela mensal) | −8,00 | −13,00 | −26,00 | R$ 200 em 24 meses / R$ 300 em 24 meses / R$ 300 em 12 meses |
| **Margem de contribuição** | **64,00** | **45,00** | **−17,50** | Antes de custos fixos da empresa e de marketing |

### Conclusão

- **No cenário médio, sim:** sobram ~R$ 45 por cliente por mês para pagar a estrutura da empresa, marketing e lucro.
- **No pessimista, não:** com processamento caro, WhatsApp por alerta e suporte manual, cada cliente dá prejuízo.
- **As três alavancas que tiram o projeto do pessimista** são justamente as do plano de validação: medir e otimizar o processamento; alertas por Telegram/push; e instalação automática para o suporte não passar de 15 minutos por cliente por mês.
- **Mesmo sendo viável, R$ 100 é difícil de vender para residência:** câmeras novas com detecção de pessoa custam R$ 130–200 e o app é grátis **[anúncio — linha Intelbras iM]**. Ver seção 7.

### Quantos clientes para pagar a empresa?

Exemplo: custos fixos da empresa de **R$ 3.000/mês** (contador, ferramentas, um pró-labore modesto) **[estimativa]** ÷ R$ 45 de margem = **~67 clientes** no cenário médio para empatar. Refazendo a margem para cada tamanho de base (com 2 câmeras por cliente, passa de 100 câmeras aos 51 clientes e entram a base fixa de R$ 300 e a mudança de servidores), a [calculadora](../prototipo/calculadora/index.html) dá **~71 clientes** **[estimativa]**, 09/12/2026.

---

## 5. Faturamento bruto × margem (corrige a tabela do briefing)

| Clientes | Faturamento bruto (R$ 100) | Margem de contribuição (médio, R$ 45) |
|---:|---:|---:|
| 10 | R$ 1.000 | R$ 450 |
| 25 | R$ 2.500 | R$ 1.125 |
| 50 | R$ 5.000 | R$ 2.250 |
| 100 | R$ 10.000 | R$ 4.500 |
| 250 | R$ 25.000 | R$ 11.250 |
| 500 | R$ 50.000 | R$ 22.500 |
| 1.000 | R$ 100.000 | R$ 45.000 |

A margem ainda paga: custos fixos da empresa, aquisição de clientes (anúncios, comissão de instalador), reposição de gateways perdidos e investimentos.

---

## 6. Gateway: modalidades e prazo de retorno (item 19)

### 6.1 Custo real de cada gateway entregue

Equipamento + frete de ida (~R$ 30) + preparação e embalagem (~R$ 10) **[estimativa]**:

| Modelo | Equipamento | **Custo entregue** |
|---|---:|---:|
| Xiaomi 4A Gigabit (OpenWrt) | ~R$ 155 **[anúncio]** | **~R$ 195** |
| Cudy WR3000 (OpenWrt) | ~R$ 210 **[anúncio]** | **~R$ 250** |
| MikroTik hEX seminovo | R$ 260 **[briefing]** | **~R$ 300** |
| MikroTik hEX novo | R$ 460 **[briefing]** | **~R$ 500** |

### 6.2 Meses para o gateway se pagar (comodato, sem taxa de adesão)

Usa a "margem antes do gateway" da seção 4.

| Custo entregue | Otimista (R$ 72) | Médio (R$ 58) | Pessimista (R$ 8,50) |
|---:|---:|---:|---:|
| R$ 195 | 2,7 meses | 3,4 meses | 23 meses |
| R$ 250 | 3,5 meses | 4,3 meses | 29 meses |
| R$ 300 | 4,2 meses | 5,2 meses | 35 meses |
| R$ 500 | 6,9 meses | 8,6 meses | 59 meses |

**Com taxa de adesão de R$ 149**, o prazo cai pela metade ou mais: no cenário médio, o hEX seminovo (R$ 300) se paga em **2,6 meses** em vez de 5,2.

### 6.3 Modalidades

| Modalidade | Para o cliente | Para nós | Recomendação |
|---|---|---|---|
| Venda do equipamento | Paga R$ 200–500 antes de ver funcionar | Zero risco | ❌ Barreira alta demais |
| Comodato puro | Nada a pagar | Todo o risco (cliente some com o aparelho) | ⚠️ Só com fidelidade |
| **Comodato + adesão + fidelidade de 12 meses** | Paga pouco para entrar | Adesão cobre boa parte do gateway; multa proporcional cobre desistência | ✅ **Recomendado** |
| **Plano anual pago à vista com desconto** | Economiza (ex.: 15%) | Gateway pago no primeiro dia; menos inadimplência | ✅ Oferecer junto |
| Aluguel embutido na mensalidade | Igual ao comodato, só muda o nome | — | Indiferente |
| Roteador do próprio cliente | Nada | Raro ser compatível | Só para casos avançados |

**Regras para o contrato de comodato:** devolução em até 15 dias após o cancelamento com etiqueta de frete paga por nós; multa pelo valor do aparelho se não devolver; e **devolução integral da adesão se as câmeras forem incompatíveis** — isso tira o medo do cliente de testar.

---

## 7. Preço: o que testar nas entrevistas

Referências de mercado em [01-analise-critica.md](01-analise-critica.md), seção 2.5.

Sugestão de hipóteses a testar com comerciantes (não são decisões):

| Hipótese | Preço |
|---|---|
| A — por câmera | R$ 59 por câmera/mês, mínimo de 2 |
| B — pacote | R$ 149/mês até 4 câmeras; R$ 29 por câmera extra |
| C — residencial | R$ 89/mês até 2 câmeras |

Em todas: adesão de R$ 149 (devolvida se incompatível), plano anual com 15% de desconto.

Com 2 câmeras, a hipótese A dá R$ 118/mês — melhor margem que os R$ 100 do briefing, e mais barato que a referência de R$ 69,90 por câmera do concorrente direto.

> **Divergência com o código do SmartGuard (09/12/2026):** a migração `V14` (PostgreSQL; `V10` na versão SQLite) do repositório do Gustavo já grava planos com outros preços: **R$ 100 com 2 câmeras, R$ 299 com 8 e R$ 899 com 32** **[confirmado — código]**. Eles não batem com as hipóteses A, B e C acima. Nenhum dos dois conjuntos é decisão. O preço sai das entrevistas, e depois disso os planos no banco devem ser ajustados (registrar a escolha em [pendencias.md](pendencias.md)).

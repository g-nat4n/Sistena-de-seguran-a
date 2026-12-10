# Resultados dos testes

> Preencha à medida que os testes acontecem. Os CSVs gerados pelo `medir.py` ficam nesta pasta.

## Equipamento usado

| Item | Detalhe |
|---|---|
| Computador (processador, memória) | |
| Sistema (Windows + Docker Desktop / Linux) | |
| Versão do Frigate | |
| Versão do SmartGuard (data do zip ou commit) | |
| Câmeras / DVR (marca, modelo) | |
| Subfluxo (resolução, q/s, codificação, kbps) | |

## Teste 1 — CPU e internet

| Data | Detector | Nº câmeras | Situação (dia/noite) | vCPU total | **vCPU/câmera** | Mbps total | **Mbps/câmera** | Inferência (ms) | Quadros pulados? |
|---|---|---:|---|---:|---:|---:|---:|---:|---|
| | CPU | 1 | | | | | | | |
| | CPU | 2 | | | | | | | |
| | CPU | todas | | | | | | | |
| | OpenVINO | todas | | | | | | | |

## Teste 2 — Alarmes falsos

| Noite | Câmera | Verdadeiros | Falsos | Causas dos falsos | Ajuste feito |
|---|---|---:|---:|---|---|
| 1 | | | | | |

## Teste 3 — Invasões encenadas

| Câmera | Andando (x/5) | Correndo (x/5) | Agachado (x/5) | Capuz (x/5) | Total (x/20) | Tempo médio até o alerta |
|---|---:|---:|---:|---:|---:|---:|
| | | | | | | |

## Teste 5 — SmartGuard × Frigate

Mesmas câmeras, mesmo subfluxo, um motor de cada vez. "Análises/s" é quantas vezes por segundo a IA roda em cada câmera (Frigate: `detect fps`; SmartGuard: 5 ÷ `DETECTION_EVERY_N_FRAMES`).

### 5a — CPU e internet

| Data | Motor | Análises/s | Nº câmeras | Situação (dia/noite) | vCPU total | **vCPU/câmera** | Mbps total | **Mbps/câmera** | Memória (MB) |
|---|---|---:|---:|---|---:|---:|---:|---:|---:|
| | Frigate (CPU) | 5 | | | | | | | |
| | SmartGuard | 5 (N=1) | | | | | | | |
| | SmartGuard | 1,25 (N=4) | | | | | | | |

### 5b — Acerto e alarmes falsos

| Medida | Meta | Frigate | SmartGuard |
|---|---|---:|---:|
| Invasões detectadas (x/20) | ≥ 19 | | |
| Andando / correndo / agachado / capuz (x/5 cada) | — | | |
| Tempo médio até o alerta (s) | < 10 | | |
| Pior tempo até o alerta (s) | — | | |
| Alarmes falsos por câmera em 7 noites | ≤ 1 | | |
| Principais causas dos falsos | — | | |

**Veredito:** ___ (qual motor seguir e por quê; registrar em `docs/pendencias.md`)

## Teste 4 — Gateway e túnel

| Teste | Gateway | Resultado | Observação |
|---|---|---|---|
| 4.1 | | | |

## Conclusões

- vCPU por câmera medido no VPS: ___ → atualizar `docs/05-custos-e-viabilidade.md`, seção 2.
- Banda por câmera: ___
- Alarmes falsos por câmera por semana (após ajustes): ___
- Invasões detectadas: ___ / 20
- SmartGuard × Frigate (Teste 5): ___ → atualizar `docs/04-ia-e-processamento.md`, seção 1

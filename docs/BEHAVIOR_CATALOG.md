# Catálogo oficial de comportamentos — SmartGuard

Sinais **anônimos** para revisão humana. Nenhum tipo declara furto ou identifica pessoa.

## Catálogo

| Código | Nome (PT) | Prioridade | Status no código | Como detecta |
|---|---|---|---|---|
| `PERSON_PASSING` | Pessoa passando | LOW | Ativo | Track se deslocando pela cena |
| `POSSIBLE_CONCEALMENT` | Possível ocultação de mercadoria | HIGH | Ativo | Pose: mão → tronco com trajetória |
| `UNUSUAL_DWELL` | Permanência incomum | MEDIUM | Ativo | Tempo parado + pouco deslocamento |
| `POSSIBLE_CARRYING` | Possível carregamento de objeto | MEDIUM | Ativo (heurística) | Punhos à frente do tronco por N frames |
| `LINE_CROSSING` | Passagem de limite | HIGH | Ativo se zona/linha configurada | Tripwire (linha virtual) |
| `POSSIBLE_PICKUP` | Possível retirada de item | HIGH | Ativo (heurística + zona prateleira) | Braço estende e retorna / zona shelf |
| `POSSIBLE_CROUCH` | Agachar / ajoelhar | MEDIUM | Ativo | Quadril/ombros baixos na pose |
| `RAPID_MOVEMENT` | Movimento brusco / corrida | MEDIUM | Ativo | Path recente alto em pouco tempo |
| `RESTRICTED_AREA_ENTRY` | Entrada em área restrita | CRITICAL | Ativo se polígono configurado | Centróide dentro do polígono |
| `AFTER_HOURS_MOVEMENT` | Movimentação fora do horário | HIGH | Ativo (app/regras de horário) | Movimento + janela de horário |
| `SUSPICIOUS_MOVEMENT` | Movimentação suspeita (genérico) | LOW/MEDIUM | Ativo (fallback) | Presença estável ou motion genérico |

## Extra (já no código)

| Código | Nome | Status |
|---|---|---|
| `GROUP_LOITERING` | Grupo parado | Ativo |
| `ABANDONED_OBJECT` | Objeto abandonado | Heurística YOLO (mochila/bolsa/mala) |
| `CUSTOM_BEHAVIOR` | Personalizado | Regras criadas em Configurações |

## Treino pelo app

- Alertas: botões **Confirmar** / **Falso positivo** → grava `alert_feedback`
- Vídeos: Configurações → **Treino com vídeos de ações** (positivo/negativo)
- Zonas: editor na câmera com **arrastar retângulo** (área/prateleira) + linha de limite
- Regras: Configurações → catálogo + regras personalizadas
- Vision lê zonas/regras/hints de confiança via `/api/internal/vision/**` (cache ~20s)
- Muitos vídeos negativos → sobe `suggestedMinConfidence` (menos falso positivo)
- Retreino completo YOLO com o dataset: etapa offline (próxima fase)

## Zonas por câmera

Arquivo: `ai/data/zones/{cameraId}.json`

```json
{
  "lines": [
    {
      "id": "entrada",
      "name": "Limite da entrada",
      "a": [0.15, 0.55],
      "b": [0.85, 0.55],
      "alertType": "LINE_CROSSING"
    }
  ],
  "polygons": [
    {
      "id": "estoque",
      "name": "Estoque",
      "points": [[0.05, 0.2], [0.35, 0.2], [0.35, 0.8], [0.05, 0.8]],
      "alertType": "RESTRICTED_AREA_ENTRY"
    }
  ],
  "shelves": [
    {
      "id": "prateleira-a",
      "name": "Prateleira A",
      "points": [[0.4, 0.25], [0.7, 0.25], [0.7, 0.55], [0.4, 0.55]],
      "alertType": "POSSIBLE_PICKUP"
    }
  ]
}
```

Coordenadas normalizadas `0..1` (largura/altura do frame).

## Prioridade de implementação

1. Afinação: `PERSON_PASSING`, `UNUSUAL_DWELL`, `POSSIBLE_CONCEALMENT`
2. Zonas: `LINE_CROSSING`, `RESTRICTED_AREA_ENTRY`, `POSSIBLE_PICKUP`
3. Pose extra: `POSSIBLE_CROUCH`, `RAPID_MOVEMENT`, `POSSIBLE_CARRYING`
4. Treino supervisionado + feedback no app

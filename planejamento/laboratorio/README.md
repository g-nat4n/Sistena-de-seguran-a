# Laboratório — testes antes de gastar dinheiro

> Os testes que respondem às perguntas 2, 3, 4, 7 e 8 da lista de validação ([docs/07](../docs/07-mvp-validacao-e-cronograma.md)).
> Os testes 1, 2, 3 e 5 custam **R$ 0**: usam o computador e as câmeras que vocês já têm.
> Anote tudo em [resultados/RESULTADOS.md](resultados/RESULTADOS.md).

---

## O que vocês precisam

- Um computador ligado na mesma rede das câmeras (Windows com **Docker Desktop**, ou Linux com Docker).
- Python 3.9 ou mais novo (só para o script de medição).
- O IP, o usuário e a senha das câmeras ou do DVR.

> **Sobre a medição no Windows:** o Docker no Windows roda dentro de uma máquina virtual (WSL2), e o número de CPU sai um pouco pior que num servidor Linux. Serve como primeira estimativa. **O número que decide o preço é o da repetição deste teste no VPS**, na Fase 1.

---

## Teste 1 — Quanto de CPU e de internet cada câmera gasta (1 dia)

### 1.1 Preparar as câmeras

No DVR ou na câmera, deixe o **subfluxo** (também chamado "stream extra" ou "sub stream") assim:

| Ajuste | Valor |
|---|---|
| Codificação | **H.264** (não H.265, não "H.264+" / "Smart Codec") |
| Resolução | 640×360, 704×480 ou a mais próxima disponível |
| Quadros por segundo | **5** |
| Taxa de bits | 256–512 kbps, constante |

Anote a resolução real: ela vai no arquivo de configuração.

### 1.2 Subir o Frigate

```
cd laboratorio/frigate
copy .env.exemplo .env          (no Linux: cp .env.exemplo .env)
```

1. Abra o `.env` e coloque a senha da câmera.
2. Abra `config/config.yml` e troque `USUARIO`, o IP e o endereço de cada câmera. Para mais câmeras, tire o `#` dos exemplos.
3. Suba:

```
docker compose up -d
docker logs frigate
```

4. No log aparece o usuário `admin` e uma senha. Entre em **https://localhost:8971** (o navegador vai reclamar do certificado; pode seguir).
5. Confira se cada câmera aparece com imagem.

### 1.3 Medir

Comece com **1 câmera**, meça; depois **2**, depois **todas**. Assim vemos se o custo cresce em linha reta.

```
cd laboratorio
python medir.py --minutos 30
```

Faça as medições em dois momentos:
- **de dia, com movimento** (pessoas passando) — é o pior caso;
- **de noite, parado** — é o caso típico do comércio fechado.

O resumo final mostra os dois números que importam: **vCPU por câmera** e **Mbps por câmera**.

### 1.4 Segunda rodada (opcional, recomendada)

Troque o detector de CPU pelo **OpenVINO em CPU** (instruções no próprio `config.yml`) e meça de novo. A diferença mostra quanto um modelo otimizado economiza num VPS.

---

## Teste 2 — Alarmes falsos (7 noites)

1. Desenhe uma **zona** em cada câmera, só na área que importa (no Frigate: *Settings → Masks / Zones*; o local exato pode mudar conforme a versão). Deixe de fora rua, calçada e árvores.
2. Deixe rodando 7 noites.
3. Toda manhã, abra a revisão do Frigate e conte, por câmera:
   - alertas **verdadeiros** (era mesmo uma pessoa na zona);
   - alertas **falsos** (inseto, sombra, farol, animal, chuva…), anotando a causa.

**Meta:** no máximo **1 falso por câmera por semana**, depois dos ajustes.

---

## Teste 3 — Invasões encenadas (1 noite)

Com o comércio ou a casa "fechados" e as luzes como ficam à noite, alguém atravessa a zona **20 vezes**:

- 5 andando normal;
- 5 rápido ou correndo;
- 5 agachado ou rente à parede;
- 5 de capuz, boné ou roupa escura.

Anote quantas viraram alerta e quanto tempo levou cada uma (cronômetro no celular).

**Meta:** **19 de 20** detectadas, cada uma em **menos de 10 segundos**.

---

## Teste 5 — SmartGuard × Frigate nas mesmas câmeras (R$ 0)

Responde à pergunta 2 da validação: **o SmartGuard serve como motor do produto?** Os dois motores olham as mesmas câmeras, com o mesmo subfluxo, e passam pelas mesmas provas dos Testes 1 a 3.

> **Licença.** O SmartGuard usa o YOLOv8 da Ultralytics, que é AGPL-3.0. Testar aqui dentro, no nosso computador, é permitido. **Oferecer isso a clientes não é**, sem trocar o modelo ou comprar a licença Enterprise ([docs/06](../docs/06-riscos-licencas-e-juridico.md)).
>
> **Segurança.** O serviço de visão do SmartGuard entrega fotos e evidências **sem login** e aceita pedidos de qualquer site ([docs/06](../docs/06-riscos-licencas-e-juridico.md), seção 4.1). Por isso a porta 8090 fica presa ao próprio computador (`127.0.0.1`). **Nunca** a publique na rede nem na internet.

### 5.1 Regras para a comparação ser justa

- **Um motor de cada vez.** Nunca meça os dois ligados juntos: um rouba CPU do outro. Antes de medir o SmartGuard, pare o Frigate (`docker compose stop` em `laboratorio/frigate`). Antes de medir o Frigate, pare o SmartGuard (`docker stop smartguard-vision`).
- **Mesmo subfluxo.** O SmartGuard vem configurado para o fluxo principal (`subtype=0`). Aqui ele usa o **subfluxo** (`subtype=1`), a 5 q/s, como no Teste 1.
- **Mesma zona.** Desenhe no SmartGuard a mesma área usada no Frigate (passo 5.3).
- **Quantos quadros vão para a IA.** O SmartGuard não tem ajuste de quadros por segundo: ele lê tudo o que a câmera manda e roda a IA em 1 de cada `DETECTION_EVERY_N_FRAMES` quadros (padrão **4**). Com a câmera a 5 q/s, dá 1,25 análises por segundo. Meça duas vezes: com `1` (5 análises/s, comparável ao `detect: fps: 5` do Frigate) e com o padrão `4`.

### 5.2 Subir o SmartGuard em Docker

Precisa da pasta do repositório do Gustavo (`Sistena-de-seguran-a`) no computador de teste. Use Docker: só assim o `medir.py` consegue medir a CPU.

1. **Construir a imagem com o YOLO** (uma vez; demora e baixa mais de 1 GB **[estimativa]**):

```
docker build -t smartguard-vision --build-arg INSTALL_YOLO=true C:\caminho\Sistena-de-seguran-a\ai
```

2. **Ligar o receptor**, numa janela separada. Ele faz o papel do backend Java: liga só o alerta de "entrada em área restrita" (o equivalente à nossa "pessoa na zona") e grava a hora de cada alerta num CSV. Sem ele, o SmartGuard filtra os alertas de um jeito imprevisível e perde o anti-repetição de 60 s.

```
cd laboratorio
python receptor_smartguard.py
```

   Se o Firewall do Windows perguntar, permita **só em rede privada**. Desligue o receptor ao fim do teste.

3. **Subir o serviço de visão** (PowerShell, dentro de `laboratorio`):

```
docker run -d --name smartguard-vision `
  -p 127.0.0.1:8090:8090 `
  --add-host=host.docker.internal:host-gateway `
  -e VISION_SERVICE_TOKEN=teste-laboratorio `
  -e SMARTGUARD_API_URL=http://host.docker.internal:8099/api `
  -e DETECTION_EVERY_N_FRAMES=1 `
  -e YOLO_CONFIDENCE=0.55 `
  -e MIN_ALERT_CONFIDENCE=0.60 `
  -e PERSON_ALERT_ENABLED=false `
  -v "${PWD}\smartguard\zonas:/app/data/zones" `
  smartguard-vision
```

   No Linux, troque os acentos graves (`` ` ``) por `\` e `${PWD}\smartguard\zonas` por `$PWD/smartguard/zonas`. Confira em http://127.0.0.1:8090/health. Na primeira detecção, ele baixa sozinho os modelos `yolov8n.pt` e `yolov8n-pose.pt`, então precisa de internet.

   Para a segunda rodada (padrão do SmartGuard), remova o container (`docker rm -f smartguard-vision`) e suba de novo com `DETECTION_EVERY_N_FRAMES=4`.

### 5.3 Desenhar a zona

Crie `laboratorio/smartguard/zonas/1.json` (o `1` é o número da câmera no passo 5.4). Os pontos vão de 0 a 1, a partir do canto de cima à esquerda da imagem. Copie os mesmos pontos da zona do Frigate:

```json
{
  "polygons": [
    {
      "id": "area-armada",
      "name": "Área armada",
      "points": [[0.10, 0.55], [0.90, 0.55], [0.90, 1.00], [0.10, 1.00]],
      "alertType": "RESTRICTED_AREA_ENTRY"
    }
  ]
}
```

Repita com `2.json`, `3.json`… para as outras câmeras.

### 5.4 Ligar as câmeras

Para cada câmera, primeiro teste o endereço e depois inicie (PowerShell; `Invoke-RestMethod` faz o papel do `curl`). Troque `USUARIO`, `SENHA`, o IP e o canal. Use o **usuário só de visualização** do gravador: a senha fica no histórico do terminal.

```
$h = @{ "X-Service-Token" = "teste-laboratorio" }
$cam = @{ cameraId = 1; cameraIdentifier = "CAM-01"; rtspUrl = "rtsp://USUARIO:SENHA@192.168.1.108:554/cam/realmonitor?channel=1&subtype=1" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8090/streams/test  -Headers $h -ContentType "application/json" -Body $cam
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8090/streams/start -Headers $h -ContentType "application/json" -Body $cam
```

Em câmera ou DVR Hikvision, o subfluxo é `rtsp://USUARIO:SENHA@IP:554/Streaming/Channels/102`. Para parar: o mesmo comando em `/streams/stop` com `@{ cameraId = 1 } | ConvertTo-Json`.

### 5.5 Medir e comparar

| Medida | Como, no SmartGuard | Como, no Frigate |
|---|---|---|
| **vCPU por câmera** e **Mbps por câmera** | `python medir.py --alvo smartguard --cameras 2 --minutos 30` (o `--cameras` é quantas você iniciou) | `python medir.py --minutos 30`, como no Teste 1 |
| **Invasões encenadas** (x/20, em < 10 s) | Repetir o Teste 3. O alerta aparece na janela do receptor; cronometre da entrada na zona até a linha `ALERTA` | Teste 3 normal |
| **Alarmes falsos em 7 noites** | Contar as linhas do CSV `resultados/alertas-smartguard-*.csv` fora das encenações. Para ver as fotos: `docker cp smartguard-vision:/app/data/evidence resultados/evidencias-smartguard`. Apague essa pasta depois de contar (LGPD) | Teste 2 normal |
| **Tempo até o alerta** | Coluna `horario` do CSV do receptor contra o cronômetro | Revisão do Frigate |

Faça as medições de CPU **nos mesmos dois momentos** do Teste 1 (dia com movimento e noite parada). As 7 noites de alarmes falsos podem ser semanas diferentes para cada motor. Anote tudo na tabela do Teste 5 em [resultados/RESULTADOS.md](resultados/RESULTADOS.md).

**O SmartGuard "passa" se:** gastar até o mesmo vCPU por câmera que o Frigate (ou até 0,5 vCPU, a meta da pergunta 3), detectar ≥ 19 de 20 invasões em < 10 s e tiver ≤ 1 alarme falso por câmera por semana. Se gastar muito mais CPU para acertar o mesmo, o custo por câmera sobe, e isso vai direto para [docs/05](../docs/05-custos-e-viabilidade.md).

---

## Teste 4 — Gateway e túnel (Fase 1, ~R$ 260–680)

Só depois do Portão 1. Precisa de 1 gateway e de um VPS.

| # | Teste | Como | Aprovado se |
|---|---|---|---|
| 4.1 | Túnel sobe sozinho | Ligar o gateway numa rede qualquer | Online no hub em < 2 min |
| 4.2 | Queda de energia | Tirar da tomada e religar, 10 vezes | 10/10 voltam em < 2 min |
| 4.3 | Queda de internet | Desligar o roteador da casa por 1 h e religar, 3 vezes | 3/3 voltam sozinhos |
| 4.4 | CGNAT | Repetir 4.1 numa internet com CGNAT (a maioria das operadoras) | Funciona |
| 4.5 | Internet 4G | Gateway atrás do roteador do celular | Funciona, vídeo estável |
| 4.6 | Tradução de IPs | Motor de IA no VPS lê a câmera pelo endereço `10.200.x.y` | Imagem estável por 24 h |
| 4.7 | Isolamento | Do VPS, tentar acessar outro aparelho da casa (computador, impressora) | **Bloqueado** |
| 4.8 | Estabilidade | 7 dias ligado | Nenhuma perda de túnel > 5 min |
| 4.9 | Configuração em série | Aplicar a configuração do zero num aparelho resetado | 1 comando, < 5 min |
| 4.10 | Teste 1 no VPS | Repetir o Teste 1 com o Frigate no VPS, câmeras pelo túnel | Anota o **vCPU por câmera real** |

O teste 4.10 é o número que vai para a planilha de custos ([docs/05](../docs/05-custos-e-viabilidade.md)).

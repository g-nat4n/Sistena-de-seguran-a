# 03 — Gateway: opções, recomendação e instalação automática

> Responde aos itens 6 e 14 do briefing. Preços pesquisados em 09/12/2026 — ver [fontes.md](fontes.md).
> Marcas de confiança: **[confirmado]**, **[anúncio]**, **[estimativa]**, **[hipótese]** (explicadas em [01-analise-critica.md](01-analise-critica.md)).

---

## 1. O que o gateway precisa fazer (e o que não precisa)

Precisa:
1. Abrir e manter um túnel WireGuard até o nosso hub, reconectando sozinho.
2. Traduzir a rede do cliente para o bloco único dele (`netmap`) e "assinar" os pedidos com o próprio IP (`masquerade`) — ver [02-arquitetura.md](02-arquitetura.md), seção 3.
3. Liberar só as câmeras, só nas portas de vídeo e de foto.
4. Aceitar configuração e atualização remotas pelo túnel.
5. Procurar câmeras na rede (ONVIF e portas comuns).

**Não** precisa: Wi-Fi, processamento de vídeo, armazenamento, velocidade alta. Duas câmeras em subfluxo somam menos de 1 Mbps.

Isso significa que **um roteador barato serve** — o que importa é estabilidade, memória suficiente para o sistema e facilidade de configurar em série.

---

## 2. Regra que elimina opções: homologação da Anatel

No Brasil é proibido **usar ou comercializar** equipamento de telecomunicações sem homologação da Anatel, e roteadores estão na lista **[confirmado — gov.br/Anatel]**. A Anatel passou a cruzar dados de importação para barrar carga sem homologação **[confirmado — notícia de nov/2025]**.

Consequência: mesmo em comodato, o gateway precisa ser um modelo **homologado no Brasil**. Isso descarta importar aparelhos baratos sem selo (como o GL.iNet Mango, US$ 29,99 lá fora **[anúncio]**), a menos que o modelo já tenha homologação — conferir no sistema da Anatel antes de comprar qualquer lote.

---

## 3. Opções avaliadas

| Opção | Preço visto | Memória | Sistema | Avaliação |
|---|---:|---|---|---|
| **MikroTik hEX RB750Gr3** (seminovo) | R$ 260 **[briefing]** | 256 MB | RouterOS 7, WireGuard nativo | ✅ **Recomendado para o piloto.** Estável, sem Wi-Fi, scriptável, API de gerenciamento |
| MikroTik hEX RB750Gr3 (novo) | R$ 460 **[briefing]** | 256 MB | idem | ✅ Igual ao acima; caro para residencial |
| MikroTik hEX lite RB750r2 | R$ 299 **[briefing]** | 64 MB | RouterOS 7 (limite recomendado pelo fabricante) | ⚠️ Funciona no básico, pouca folga. Mesmo preço do hEX seminovo, que é melhor |
| MikroTik hAP lite RB941 | R$ 200–275 **[anúncio]** | 32 MB | RouterOS 7 no limite mínimo | ❌ Fabricante recomenda 64 MB+ para RouterOS 7; usuários relatam WireGuard instável |
| MikroTik hEX refresh E50UG | US$ 59,95 (preço sugerido fora do Brasil) **[anúncio]** | 512 MB | RouterOS 7 | 👀 Acompanhar. Não achamos à venda no Brasil; conferir homologação |
| **Xiaomi Mi Router 4A Gigabit** | R$ 148–160 **[anúncio]** | 128 MB | OpenWrt (instalação não oficial) | 🧪 **Candidato barato nº 1.** Vendido oficialmente no Brasil. Exige gravar OpenWrt unidade por unidade — conferir a revisão de hardware antes |
| **Cudy WR3000** | R$ 198–220 **[anúncio]** | 256 MB* | OpenWrt suportado pelo fabricante | 🧪 **Candidato barato nº 2.** Anúncios trazem número de homologação Anatel; gravação de OpenWrt mais simples |
| Raspberry Pi Zero 2 W | R$ 260–340 **[anúncio]** | 512 MB | Linux | ⚠️ Mais caro que roteador, sem porta de rede, cartão SD falha. Só se quisermos processar vídeo no cliente |
| Orange Pi Zero 3 (1 GB) | a partir de R$ 279 **[anúncio]** | 1 GB | Linux | ⚠️ Mesma observação; útil para testar o modo "repetidor de vídeo" (go2rtc) |
| Roteador usado com OpenWrt | R$ 80–150 **[estimativa]** | varia | OpenWrt | ❌ Frota misturada = suporte impossível |
| Roteador do próprio cliente | R$ 0 | — | — | ⚠️ Raro no Brasil (roteador é da operadora). Só para clientes avançados |

\* Memória do Cudy WR3000 a conferir na ficha técnica oficial.

### 3.1 Uma opção sem gateway nenhum (pesquisa de longo prazo)

DVRs e NVRs Hikvision (protocolo **ISUP/EHome**) e Dahua/Intelbras (**registro automático**) conseguem se conectar sozinhos a um servidor central — sem gateway e sem abrir porta. Se funcionar, o custo de hardware para clientes com esses aparelhos cai a zero.

O obstáculo: encontramos servidores ISUP de código aberto apenas parciais ou de teste, e para Dahua o lado servidor depende do SDK do fabricante **[confirmado — documentação Dahua e repositórios no GitHub]**. Vale um estudo de uma semana **depois** do MVP, porque Intelbras (base Dahua) e Hikvision dominam o mercado brasileiro.

---

## 4. Recomendação

1. **Piloto:** MikroTik hEX RB750Gr3 seminovo. É o caminho com menos surpresas: WireGuard nativo e estável, RouterOS tem API para automação, e vocês já pesquisaram o preço.
2. **Em paralelo, testar um candidato barato** (Xiaomi 4A Gigabit ou Cudy WR3000) com OpenWrt, com o mesmo roteiro de testes.
3. **Escolher um modelo só para a frota.** Dois modelos já dobram o trabalho de suporte, scripts e estoque.
4. **Critérios de aprovação** (os dois candidatos passam pelos mesmos testes — roteiro em [laboratorio/README.md](../laboratorio/README.md)):
   - volta sozinho depois de tirar da tomada: 10 de 10 vezes, em menos de 2 minutos;
   - volta sozinho depois de derrubar a internet por 1 hora: 10 de 10;
   - funciona atrás de CGNAT e de internet 4G;
   - 7 dias ligado sem reiniciar e sem perder o túnel;
   - configuração completa aplicada por um único comando, em menos de 5 minutos.

---

## 5. Instalação automática do cliente (item 14)

### 5.1 O caminho completo

| Passo | Quem | O que acontece | Automático? |
|---|---|---|---|
| 1 | Cliente | Cadastro no site, aceite do contrato e da política de privacidade, pagamento | ✅ |
| 2 | Sistema | Cria cliente; reserva IP de túnel e bloco de câmeras; gera chaves; gera arquivo de configuração do gateway | ✅ |
| 3 | Nós | Liga o gateway na bancada, roda **1 comando**, cola etiqueta com QR code | 5 min manuais |
| 4 | Nós | Envio pelos Correios/transportadora; código de rastreio vai ao cliente | semi |
| 5 | Cliente | Liga o gateway na tomada e num cabo do roteador | 2 min |
| 6 | Sistema | Gateway conecta, informa a rede da casa, aplica a tradução de IPs | ✅ |
| 7 | Sistema | Busca câmeras; painel mostra a lista | ✅ |
| 8 | Cliente | Informa usuário e senha do DVR (o assistente ensina a criar um usuário só de visualização) | 3 min |
| 9 | Sistema | Testa os endereços de vídeo do fabricante; mostra foto de cada câmera | ✅ |
| 10 | Cliente | Escolhe as câmeras, desenha a zona sobre a foto, escolhe o horário | 5 min |
| 11 | Sistema | Gera a configuração do motor de IA e começa a monitorar | ✅ |
| 12 | Cliente | **Teste final:** passa na frente da câmera e recebe o alerta no celular | 1 min |

O passo 12 é importante: o cliente vê o produto funcionando antes de o suporte "sair de cena".

### 5.2 Pontos onde a instalação vai travar (e o que o assistente deve fazer)

| Problema | Sintoma | Resposta do sistema |
|---|---|---|
| Cliente ligou o gateway na rede de convidados ou num repetidor isolado | Gateway online, nenhuma câmera encontrada | Mensagem: "ligue o gateway numa porta do roteador principal" com foto |
| Câmeras Wi-Fi em outra rede | idem | Pedir a rede onde estão as câmeras |
| Senha do DVR errada | RTSP recusado | Pedir de novo; após 3 tentativas, oferecer suporte |
| Subfluxo desligado ou em H.265 | Vídeo não abre ou CPU alta | Tutorial com fotos do menu do DVR para ligar o subfluxo em H.264 |
| DVR antigo sem RTSP | Nenhum endereço funciona | Informar incompatibilidade e **devolver o dinheiro** — a promessa é "se não for compatível, não paga" |
| Rede do cliente colide com nossas faixas | Detectado no passo 6 | Trocar o bloco do cliente automaticamente |

### 5.3 Como fica a configuração do gateway (rascunho — **não testado**)

Rascunho em RouterOS 7, só para mostrar a ideia. **Testar em bancada antes de qualquer uso** — os valores em MAIÚSCULAS são preenchidos pela API.

```
# 1) Túnel até o hub
/interface wireguard add name=wg-nuvem private-key="CHAVE_PRIVADA_GATEWAY"
/interface wireguard peers add interface=wg-nuvem public-key="CHAVE_PUBLICA_HUB" \
    endpoint-address=vpn.SEUDOMINIO.com.br endpoint-port=51820 \
    allowed-address=172.30.0.0/16 persistent-keepalive=25s
/ip address add address=172.30.0.NN/16 interface=wg-nuvem

# 2) Tradução: 10.200.NN.x (nosso) -> rede real do cliente
/ip firewall nat add chain=dstnat in-interface=wg-nuvem \
    dst-address=10.200.NN.0/24 action=netmap to-addresses=REDE_DO_CLIENTE/24

# 3) As câmeras respondem ao gateway, não ao roteador da operadora
/ip firewall nat add chain=srcnat src-address=172.30.0.0/16 \
    out-interface=ether1 action=masquerade

# 4) Só vídeo e foto, só das câmeras autorizadas
/ip firewall filter add chain=forward in-interface=wg-nuvem \
    dst-address-list=cameras-liberadas protocol=tcp dst-port=554,80 action=accept
/ip firewall filter add chain=forward in-interface=wg-nuvem action=drop
```

A "rede do cliente" só é conhecida quando o gateway liga na casa. O RouterOS permite rodar um script quando o DHCP entrega o endereço: é ali que a regra do passo 2 é atualizada sozinha. No hub, o túnel desse gateway aceita `172.30.0.NN/32` e `10.200.NN.0/24`.

### 5.4 Alternativa com OpenWrt: gateway como "repetidor de vídeo"

Em vez de traduzir IPs, o gateway roda um repetidor de vídeo (`go2rtc` ou `MediaMTX`, ambos MIT **[confirmado]**). O motor de IA pede `rtsp://172.30.0.NN:8554/camera1` e o gateway busca na câmera. Vantagens: nenhuma regra de tradução, a senha da câmera pode ficar só no gateway. Desvantagens: precisa de OpenWrt ou Linux, e um programa a mais para atualizar. Vale testar no candidato OpenWrt.

---

## 6. Atualização remota

- **Configuração:** a API gera o arquivo novo e aplica pelo túnel (API do RouterOS ou SSH no OpenWrt). Sempre guardar a versão anterior para voltar atrás.
- **Sistema do gateway:** atualizar em lotes (1 aparelho → 10% → todos), sempre com um aparelho idêntico na bancada testado antes.
- **Nunca** atualizar todos de uma vez, e nunca atualizar sem conseguir desfazer.

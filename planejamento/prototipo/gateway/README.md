# Gateway: modelos de configuração

> ## ⚠️ NÃO TESTADO — depende do Teste 4 do laboratório (Fase 1)
>
> Nenhum destes arquivos foi aplicado num aparelho de verdade. Comandos marcados **[hipótese]** dependem da versão do RouterOS 7 ou do OpenWrt e precisam ser conferidos na bancada. Cada bloco só vale depois que o teste correspondente passar ([laboratorio/README.md](../../laboratorio/README.md), Teste 4):
>
> | Teste | O que valida | Bloco dos modelos |
> |---|---|---|
> | 4.1 Túnel sobe sozinho | WireGuard de saída, keepalive 25 s | 4 (túnel) |
> | 4.2 Queda de energia ×10 | Configuração persiste e túnel volta em < 2 min | 4 e 9 (vigia) |
> | 4.3 Queda de internet ×3 | Reconexão sozinha | 9 (vigia do túnel) |
> | 4.4 CGNAT | Túnel só de saída, sem abrir porta | 4 |
> | 4.5 Internet 4G | Idem, atrás do roteador do celular | 4 |
> | 4.6 Tradução de IPs | Netmap `10.200.N.x` → rede da casa, descoberta pelo DHCP | 3 e 6 |
> | 4.7 Isolamento | Do VPS, computador e impressora da casa ficam inacessíveis | 7 (firewall) |
> | 4.8 Estabilidade 7 dias | Nenhuma perda de túnel > 5 min | 4 e 9 |
> | 4.9 Configuração em série | Do zero, 1 comando, < 5 min | gerador + aplicação abaixo |

## O que tem aqui

| Arquivo | Para quê |
|---|---|
| `routeros.rsc.modelo` | MikroTik hEX RB750Gr3 (RouterOS 7), o recomendado para o piloto ([docs/03](../../docs/03-gateway.md), seção 4) |
| `openwrt-uci.modelo` | Candidatos baratos com OpenWrt (Cudy WR3000, Xiaomi 4A Gigabit), mesmo comportamento |
| `gerar.py` | Preenche um modelo para um cliente. Python 3.9+, só biblioteca padrão |

Os dois modelos fazem a mesma coisa ([docs/02](../../docs/02-arquitetura.md), seções 3, 4.1, 4.2 e 5):

1. Pegam IP na casa por DHCP. Uma porta só fica ligada.
2. Abrem o túnel WireGuard **de saída** até o hub, com sinal de vida a cada 25 s. Por isso não precisa mexer no roteador do cliente.
3. Traduzem `10.200.N.0/24` para a rede da casa (`netmap`). Um script descobre sozinho o `/24` da casa quando o DHCP responde, e recusa se houver colisão com as nossas faixas.
4. Fazem `masquerade`, para as câmeras responderem ao gateway.
5. Só deixam o túnel chegar às **câmeras escolhidas**, nas portas **554** (vídeo) e **80** (foto). A lista começa vazia; a API acrescenta cada câmera pelo túnel.
6. Aceitam administração **só pelo túnel**, só do endereço de gestão. Usam um usuário próprio com senha única e desligam o que não usamos (telnet, FTP, web, API sem TLS, MAC-server, descoberta de vizinhos, DNS aberto).
7. Têm um vigia: sem "aperto de mão" com o hub há mais de 3 minutos, o túnel é reiniciado.

## Como gerar

O número `N` normalmente é o id do cliente, mas é o **número do bloco**: vai de 2 a 1023. O 0 é o endereço de rede, o 1 é o hub, e o `/14` tem 1.024 blocos.

| N | IP no túnel | Bloco das câmeras |
|---|---|---|
| 37 | 172.30.0.37 | 10.200.37.0/24 |
| 300 | 172.30.1.44 | 10.201.44.0/24 |

Regra: `172.30.(N÷256).(N mod 256)` e `10.(200+N÷256).(N mod 256).0/24`.

```
# PowerShell; a chave privada pode vir de fora ou ser gerada com `wg genkey`
$env:GW_WG_PRIVADA = "<chave privada do gateway>"
python prototipo/gateway/gerar.py --cliente-id 37 --modelo routeros `
    --hub-endpoint vpn.exemplo.com.br:51820 --hub-pubkey "<chave pública do hub>" `
    --serie GW-2612-37 --saida C:/bancada/gw-37.rsc
```

- `--rede-local 192.168.0.0/24` é opcional. Sem ele, o gateway descobre a rede na casa.
- No OpenWrt é obrigatório `--ssh-chave-gestao "ssh-ed25519 AAAA... gestao"`.
- A saída **não pode** ficar dentro do repositório, porque contém a chave privada. O gerador recusa.
- Ao lado da saída sai `<saida>.segredos.json`, com a senha do aparelho e a chave pública. A API guarda os dois cifrados no banco (`gateways.senha_admin_cifrada`, `wg_chave_publica`), e depois o arquivo **deve ser apagado**. Se o `wg` não estiver instalado, a chave pública sai vazia e a API calcula.
- No hub, o par desse gateway aceita só `IP_TUNEL/32` e o bloco `/24` (o gerador imprime os dois).

## Como aplicar na bancada (1 comando)

**MikroTik:** com o aparelho de fábrica, copie o arquivo para a memória e rode:

```
scp C:/bancada/gw-37.rsc admin@192.168.88.1:flash/gateway.rsc
ssh admin@192.168.88.1 "/system reset-configuration no-defaults=yes skip-backup=yes run-after-reset=flash/gateway.rsc"
```

O aparelho apaga tudo, reinicia e aplica o arquivo. Depois disso, só se entra nele **pelo túnel**: a conferência da bancada é ver o gateway online no hub (teste 4.1). Para recuperar um aparelho travado, use o Netinstall da MikroTik.

**OpenWrt:** com o OpenWrt recém-instalado:

```
ssh root@192.168.1.1 "sh -s" < C:/bancada/gw-37.sh
```

## Ainda falta

- Testar cada bloco na bancada (quadro acima) e trocar as marcas **[hipótese]** pelo resultado.
- O hub: a configuração do lado da nuvem (pares, bloqueio gateway↔gateway, rotas para `10.200.0.0/14`) ainda não está escrita.
- A busca de câmeras (ONVIF e portas 554, 80, 8000, 37777) pelo próprio gateway ([docs/03](../../docs/03-gateway.md), seção 5).
- Integrar o gerador à API: o cadastro "preparar gateway" do painel chama esta lógica ([docs/02](../../docs/02-arquitetura.md), seção 4.1).

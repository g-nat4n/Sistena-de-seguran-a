# MikroTik hEX → painel cloud

A VPN/WireGuard no hEX **já está pronta**. Este guia cobre só o cadastro no **SmartGuard Cloud** para alcançar o PC da loja.

## O que o painel guarda

No gateway/site (tipo **MikroTik**):

| Campo | Exemplo | Uso |
| --- | --- | --- |
| `apiBaseUrl` | `http://10.10.0.2:8080/api` | API do PC SmartGuard no IP da VPN |
| `viewerBaseUrl` | `http://10.10.0.2:8889` | MediaMTX (preview / WHEP) |
| `publicHost` | endpoint WG ou IP de referência | Só documentação no painel |
| `deviceKey` | gerada no cadastro | Cloud → PC em `/api/gateway/site-overview` |

O cloud **não** configura RouterOS. Ele testa saúde e lê câmeras/alertas quando o túnel está no ar.

## Passos no painel

1. Abra **Sites / Gateways**.
2. Cadastre o site: cliente, nome, tipo **MikroTik**.
3. Preencha `apiBaseUrl` e `viewerBaseUrl` com o IP do PC **na VPN** (não o IP LAN da câmera).
4. Copie a `deviceKey` gerada.
5. No PC da loja, configure a mesma chave (e o viewer remoto, se ainda não estiver):

```bash
SMARTGUARD_GATEWAY_DEVICE_KEY=<deviceKey do painel>
REMOTE_GATEWAY_ENABLED=true
REMOTE_VIEWER_BASE_URL=http://10.10.0.2:8889
```

(Em `application.yml` / env: `smartguard.gateway.device-key` e `smartguard.remote.*`.)

6. No painel: **Testar conexão** → deve marcar **ONLINE** (GET `{apiBaseUrl}/health`).
7. **Abrir site** → carregar câmeras/alertas e usar links **Preview** / **WHEP**.

## Checklist se o health falhar

- Túnel WireGuard ativo (cloud consegue ping/rota até o IP do PC).
- SmartGuard da loja ligado na porta da API (ex.: 8080).
- `apiBaseUrl` com `/api` no final (ou só host:porta — o backend normaliza).
- Firewall da loja/VPS permitindo a origem do servidor cloud.
- CGNAT sem rota: aí seria preciso relay/VPS (fora deste passo).

## Relacionado

- Rede/Tailscale + MediaMTX: [`ACESSO_REMOTO_INTELBRAS.md`](./ACESSO_REMOTO_INTELBRAS.md)
- APIs: `PUT /api/company/gateways/{id}/connection`, `POST .../health`, `GET .../remote/cameras`, `GET .../remote/alerts`

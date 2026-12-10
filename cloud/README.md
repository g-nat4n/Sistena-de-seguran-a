# SmartGuard Cloud

Painel multi-tenant da operadora e portal do cliente.

## Funções

| Área | Rota |
|------|------|
| Overview | `/` |
| Câmeras | `/cameras` |
| Monitoramento online/offline | `/monitoramento` |
| Alertas / histórico | `/alertas` |
| Config IA | `/ia` |
| Ao vivo (snapshot/HLS do edge) | `/ao-vivo` |
| Mensalidades / faturas | `/mensalidades` |
| Clientes / planos / lojas / gateways | `/clientes` … |
| Telegram + WhatsApp por cliente | `/notificacoes` |
| Acesso individual do cliente | `/acessos` |

## Como rodar

```bash
# API (SQLite local ou postgres)
cd backend
.\mvnw.cmd spring-boot:run
# ou: .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=postgres"

cd cloud
npm install
npm run dev
```

Abra http://localhost:5174

## Logins

| E-mail | Senha | Role |
|--------|-------|------|
| `empresa@smartguard.local` | `admin123` | `COMPANY_ADMIN` |
| usuário criado em **Acessos** | (definida) | `CUSTOMER_USER` |

## Edge heartbeat (ao vivo)

```http
POST /api/gateway/heartbeat
Content-Type: application/json

{
  "deviceKey": "<chave do gateway>",
  "snapshotUrl": "https://edge.../snap.jpg",
  "hlsUrl": "https://edge.../index.m3u8"
}
```

## Cobrança

- Faturas internas com `externalRef`
- Baixa manual no painel ou webhook:

```http
POST /api/billing/webhook
{ "externalRef": "SG-XXXXXXXXXXXX" }
```

## WhatsApp (Meta Cloud API)

Defina em `app_settings`:

- `notify_whatsapp_token`
- `notify_whatsapp_phone_number_id`

No cloud, ative o telefone por cliente em **Telegram/WhatsApp**.

## Variáveis

| Variável | Padrão |
|----------|--------|
| `VITE_API_BASE_URL` | `http://localhost:8080/api` |

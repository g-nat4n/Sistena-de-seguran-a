## SmartGuard AI 1.4.5

### Acesso pelo painel cloud (MikroTik / VPN)
- Endpoint `/api/gateway/site-overview` para o painel ler câmeras e alertas da loja
- Em **Este computador**: campo para colar a `deviceKey` do Sites / Gateways
- URL do viewer MediaMTX na VPN configurável no app
- API escuta em `0.0.0.0` quando o acesso LAN está ligado (padrão)

### Correções
- Conversor SQLite de datas não quebra mais o perfil Postgres

### Atualização
- Windows: update automático pelo GitHub Releases, ou reinstale o `SmartGuard-AI-Setup.exe`
- Dados em `%ProgramData%\SmartGuard` não são apagados

### Depois de instalar (PC da loja)
1. Abra **Este computador**
2. Cole a `deviceKey` do painel cloud e salve
3. Reinicie o app
4. No painel: **Testar conexão** → ONLINE → **Abrir site**

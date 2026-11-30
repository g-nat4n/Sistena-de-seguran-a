# SmartGuard AI — APK Android

O app Android conecta no servidor da loja via Tailscale (ou mesma rede).

## Instalação no celular

1. Instale e entre no **Tailscale** (mesma conta do PC).
2. Instale o APK `SmartGuard-AI.apk`.
3. Abra o app.
4. Confirme o endereço do servidor, ex.: `http://100.73.67.50:4173`.
5. Toque em **Conectar ao servidor**.
6. Faça login/cadastro normalmente.

## Gerar o APK (dev)

```bash
cd frontend
npm run apk:debug
```

O arquivo fica em:

`frontend/android/app/build/outputs/apk/debug/app-debug.apk`

## Observações

- O PC precisa estar com SmartGuard aberto.
- O IP Tailscale do PC pode mudar; se mudar, atualize no app.
- Em Android, permita instalar apps de fontes desconhecidas para o APK de debug.

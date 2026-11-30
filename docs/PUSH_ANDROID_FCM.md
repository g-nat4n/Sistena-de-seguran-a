# Push Android (notificação estilo WhatsApp)

Para o alerta aparecer na **bandeja do Android** com o app fechado, usamos Firebase Cloud Messaging (FCM).

## 1) Criar projeto Firebase

1. Acesse [Firebase Console](https://console.firebase.google.com/)
2. Crie um projeto (ex.: `SmartGuard`)
3. Adicione um app **Android**
4. Package name: `br.com.smartguard.app`
5. Baixe o arquivo `google-services.json`
6. Coloque em:
   `frontend/android/app/google-services.json`

## 2) Credenciais do servidor (backend)

1. No Firebase: ⚙️ Project settings → **Service accounts**
2. Gere uma chave JSON
3. Salve o arquivo no PC servidor, ex.:
   `C:\SmartGuard\firebase-service-account.json`
4. No ambiente do SmartGuard Desktop / API:

```bat
set FCM_ENABLED=true
set FCM_CREDENTIALS_FILE=C:\SmartGuard\firebase-service-account.json
```

## 3) Gerar APK com push

```bash
cd frontend
npm run build:android
cd android
gradlew.bat assembleDebug
```

APK:
`frontend/android/app/build/outputs/apk/debug/app-debug.apk`

## 4) Uso

1. Instale o APK
2. Conecte no servidor (Tailscale)
3. Faça login
4. Aceite a permissão de notificação
5. Ao nascer um alerta HIGH/CRITICAL, o celular recebe push na bandeja

## Observação

Sem `google-services.json` + credenciais FCM, o app ainda mostra notificação nativa quando está aberto/em segundo plano (Local Notifications). Com FCM, funciona também com o app fechado.

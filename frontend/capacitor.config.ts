import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'br.com.smartguard.app',
  appName: 'SmartGuard AI',
  webDir: 'dist',
  server: {
    // http evita mixed-content: WebView https://localhost bloqueava chamadas http://100.x (login/cadastro)
    androidScheme: 'http',
    cleartext: true,
    // '*' = nunca abre Chrome; tudo fica no WebView do APK
    allowNavigation: ['*'],
  },
  android: {
    allowMixedContent: true,
  },
  // HTTP nativo: bypass CORS/mixed-content do WebView (login/cadastro no APK)
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
  },
}

export default config

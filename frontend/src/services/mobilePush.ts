/**
 * Notificações no Android ficam desligadas por enquanto.
 * Pedir permissão / registrar FCM sem google-services.json derrubava o APK.
 * Quando o Firebase estiver configurado, reativamos o fluxo completo.
 */

export function isNativeAndroid(): boolean {
  return false
}

export async function ensureNativeAlertChannel(): Promise<void> {
  // no-op
}

export async function showNativeAlertNotification(_payload: {
  title: string
  body: string
  alertId?: number | string
}): Promise<boolean> {
  return false
}

export async function registerMobilePush(): Promise<void> {
  // no-op — evita crash ao permitir notificação
}

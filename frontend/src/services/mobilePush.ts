import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { PushNotifications } from '@capacitor/push-notifications'
import { api } from './api'

const CHANNEL_ID = 'smartguard-alerts'

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

export async function ensureNativeAlertChannel(): Promise<void> {
  if (!isNativeAndroid()) return
  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'Alertas SmartGuard',
    description: 'Alertas de segurança em tempo real',
    importance: 5,
    visibility: 1,
    sound: 'default',
    vibration: true,
  })
}

export async function showNativeAlertNotification(payload: {
  title: string
  body: string
  alertId?: number | string
}): Promise<boolean> {
  if (!isNativeAndroid()) return false
  await ensureNativeAlertChannel()
  const perm = await LocalNotifications.requestPermissions()
  if (perm.display !== 'granted') return false

  const idBase = payload.alertId != null ? Number(payload.alertId) : Date.now()
  const id = Number.isFinite(idBase) ? Math.abs(Math.trunc(idBase)) % 2_000_000_000 : Date.now() % 2_000_000_000

  await LocalNotifications.schedule({
    notifications: [
      {
        id,
        title: payload.title,
        body: payload.body,
        channelId: CHANNEL_ID,
        schedule: { at: new Date(Date.now() + 250) },
        extra: { alertId: payload.alertId ?? null },
      },
    ],
  })
  return true
}

export async function registerMobilePush(): Promise<void> {
  if (!isNativeAndroid()) return

  await ensureNativeAlertChannel()

  const localPerm = await LocalNotifications.requestPermissions()
  if (localPerm.display !== 'granted') {
    console.warn('Permissão de notificação local negada')
  }

  let pushPerm = await PushNotifications.checkPermissions()
  if (pushPerm.receive !== 'granted') {
    pushPerm = await PushNotifications.requestPermissions()
  }
  if (pushPerm.receive !== 'granted') {
    console.warn('Permissão de push negada — notificações locais ainda podem funcionar com o app aberto')
    return
  }

  await PushNotifications.register()

  PushNotifications.addListener('registration', (token) => {
    void api
      .post('/devices/push-token', {
        token: token.value,
        platform: 'android',
      })
      .catch((err) => console.warn('Falha ao registrar token FCM', err))
  })

  PushNotifications.addListener('registrationError', (err) => {
    console.warn('Falha no registro FCM', err)
  })

  PushNotifications.addListener('pushNotificationReceived', (notification) => {
    void showNativeAlertNotification({
      title: notification.title || '🚨 ATENÇÃO · SmartGuard',
      body: notification.body || 'Novo alerta',
      alertId: notification.data?.alertId,
    })
  })

  PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
    const alertId = action.notification?.data?.alertId
    window.dispatchEvent(
      new CustomEvent('smartguard-open-alert', {
        detail: { alertId },
      }),
    )
  })

  LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
    const alertId = action.notification?.extra?.alertId
    window.dispatchEvent(
      new CustomEvent('smartguard-open-alert', {
        detail: { alertId },
      }),
    )
  })
}

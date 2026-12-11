// Notificaciones push en este dispositivo.
// - Web / PWA: Firebase Cloud Messaging con la clave VAPID (VITE_FIREBASE_VAPID_KEY).
// - App Android: plugin nativo, solo si se compiló con google-services.json (VITE_ANDROID_PUSH=1).
import { isNative } from './native';
import { loadFirebase, isFirebaseConfigured } from '../services/firebase';

const env = import.meta.env;

export function pushSupport() {
  if (!isFirebaseConfigured()) return { ok: false, reason: 'Las notificaciones funcionan con la app en la nube.' };
  if (isNative()) {
    return env.VITE_ANDROID_PUSH === '1'
      ? { ok: true, native: true }
      : { ok: false, reason: 'Esta versión de la app Android todavía no tiene las notificaciones activadas.' };
  }
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: 'Este navegador no soporta notificaciones. En iPhone, instalá la app en la pantalla de inicio.' };
  }
  if (!env.VITE_FIREBASE_VAPID_KEY) return { ok: false, reason: 'Falta configurar la clave de notificaciones web (VAPID).' };
  return { ok: true, native: false };
}

export const pushPermission = () => (typeof Notification !== 'undefined' ? Notification.permission : 'default');

// Pide permiso, obtiene el token del dispositivo y lo devuelve para guardarlo en el servidor.
export async function enablePush({ onMessage } = {}) {
  const support = pushSupport();
  if (!support.ok) throw new Error(support.reason);

  if (support.native) {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive !== 'granted') perm = await PushNotifications.requestPermissions();
    if (perm.receive !== 'granted') throw new Error('No diste permiso para las notificaciones. Activalo en Ajustes > Apps > NexCoach.');
    await PushNotifications.createChannel?.({ id: 'nexcoach', name: 'Avisos', importance: 4 }).catch(() => {});
    const token = await new Promise((resolve, reject) => {
      PushNotifications.addListener('registration', t => resolve(t.value));
      PushNotifications.addListener('registrationError', e => reject(new Error(e.error || 'No se pudo registrar el dispositivo.')));
      PushNotifications.register();
    });
    if (onMessage) {
      PushNotifications.addListener('pushNotificationReceived', n => onMessage({ title: n.title, body: n.body, tab: n.data?.tab }));
      PushNotifications.addListener('pushNotificationActionPerformed', a => onMessage({ open: true, tab: a.notification?.data?.tab }));
    }
    return { token, platform: 'android' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('No diste permiso para las notificaciones. Podés activarlo desde el candado de la barra de direcciones.');
  const reg = await navigator.serviceWorker.ready;
  const f = await loadFirebase();
  const messaging = await import('firebase/messaging');
  if (!(await messaging.isSupported())) throw new Error('Este navegador no soporta notificaciones push.');
  const m = messaging.getMessaging(f.app);
  const token = await messaging.getToken(m, { vapidKey: env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg });
  if (onMessage) messaging.onMessage(m, p => onMessage({ title: p.notification?.title, body: p.notification?.body, tab: p.data?.tab }));
  return { token, platform: 'web' };
}

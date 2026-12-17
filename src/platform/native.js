// Yalnızca iPhone/Android uygulamasında çalışan şeyler: titreşim ve uygulama arka plana geçince kayıt.
// Tarayıcıda hepsi sessizce hiçbir şey yapmaz.
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { App } from '@capacitor/app';

export const isNative = Capacitor.isNativePlatform();

/** Titreşim: 'light' (kediyi sevmek), 'medium' (satın alma), 'success' (altın kedi, yeni mekân). */
export function haptic(kind = 'light') {
  if (!isNative) return;
  const p = kind === 'success'
    ? Haptics.notification({ type: NotificationType.Success })
    : Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
  p.catch(() => {});
}

/** Uygulama arka plana geçince (ve geri gelince) çağrılır. */
export function onAppState(cb) {
  if (!isNative) return;
  App.addListener('appStateChange', ({ isActive }) => cb(isActive)).catch(() => {});
}

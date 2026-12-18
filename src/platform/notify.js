// Yerel bildirim (internet ve sunucu yok): oyun arka plana geçince kurulur, oyuna dönünce silinir.
// Tarayıcıda hepsi sessizce hiçbir şey yapmaz.
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './native.js';

const RETURN_ID = 1;

export const notify = {
  /** İzin penceresini gösterir (iOS yalnızca ilk seferde sorar); izin verildiyse true. */
  async ask() {
    if (!isNative) return false;
    try { return (await LocalNotifications.requestPermissions()).display === 'granted'; } catch { return false; }
  },
  async granted() {
    if (!isNative) return false;
    try { return (await LocalNotifications.checkPermissions()).display === 'granted'; } catch { return false; }
  },
  /** Dönüş bildirimini `seconds` saniye sonrasına kurar (öncekini siler). */
  async scheduleReturn({ seconds, title, body }) {
    if (!isNative) return;
    try {
      await LocalNotifications.cancel({ notifications: [{ id: RETURN_ID }] });
      await LocalNotifications.schedule({ notifications: [{ id: RETURN_ID, title, body, schedule: { at: new Date(Date.now() + seconds * 1000), allowWhileIdle: true } }] });
    } catch { /* izin yoksa ya da eklenti yoksa oyun sürer */ }
  },
  async cancelReturn() {
    if (!isNative) return;
    try { await LocalNotifications.cancel({ notifications: [{ id: RETURN_ID }] }); } catch { /* yok say */ }
  },
};

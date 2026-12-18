// Kaydın cihazda tutulduğu tek yer.
// Tarayıcıda localStorage. iPhone/Android uygulamasında asıl kayıt Capacitor Preferences'te
// (iOS'un yer açmak için silebildiği WebView depolamasında değil); oyun açılışta oradan okur,
// her kayıtta ikisine birden yazar. Oyunun geri kalanı eşzamanlı load/save görür.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { cloud } from './cloud.js';

const KEY = 'kedi-oyunu-save';
const CORRUPT_KEY = 'kedi-oyunu-save-bozuk';
const native = Capacitor.isNativePlatform();

const local = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* depolama dolu ya da kapalı: oyun sürer */ } },
};

export const storage = {
  /** Uygulamada: kalıcı kaydı açılıştan önce belleğe alır (yoksa eski WebView kaydını taşır). */
  async init() {
    if (!native) return;
    try {
      const { value } = await Preferences.get({ key: KEY });
      if (value != null) local.set(KEY, value);
      else {
        const old = local.get(KEY);
        if (old) await Preferences.set({ key: KEY, value: old });
      }
    } catch { /* eklenti yoksa tarayıcı kaydıyla sürer */ }
  },
  load() {
    return local.get(KEY);
  },
  save(text) {
    local.set(KEY, text);
    if (native) Preferences.set({ key: KEY, value: text }).catch(() => {});
    cloud.save(text); // iCloud'a en çok dakikada bir
  },
  backupCorrupt(text) {
    local.set(CORRUPT_KEY, text ?? '');
    if (native) Preferences.set({ key: CORRUPT_KEY, value: text ?? '' }).catch(() => {});
  },
};

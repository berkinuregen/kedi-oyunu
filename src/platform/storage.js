// Kaydın cihazda tutulduğu tek yer. Aşama 2'de Capacitor Preferences'e geçerken yalnızca bu dosya değişecek.
const KEY = 'kedi-oyunu-save';
const CORRUPT_KEY = 'kedi-oyunu-save-bozuk';

export const storage = {
  load() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  },
  save(text) {
    try { localStorage.setItem(KEY, text); } catch { /* depolama dolu ya da kapalı: oyun sürer */ }
  },
  backupCorrupt(text) {
    try { localStorage.setItem(CORRUPT_KEY, text ?? ''); } catch { /* yok say */ }
  },
};

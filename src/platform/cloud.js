// iCloud'daki oyun kaydı (yalnızca iPhone uygulamasında; ios/App/App/CapacitorView.swift içindeki CloudSave eklentisi).
// Tarayıcıda ve eklenti yoksa hiçbir şey yapmaz.
import { registerPlugin } from '@capacitor/core';
import { isNative } from './native.js';

const CloudSave = registerPlugin('CloudSave');
const KEY = 'meowtown-save';
const MIN_GAP_MS = 60_000; // iCloud deposu sık yazmayı kısıtlar: en çok dakikada bir

let lastWrite = 0;
let pending = null;

export const cloud = {
  async load() {
    if (!isNative) return null;
    try { return (await CloudSave.get({ key: KEY })).value ?? null; } catch { return null; }
  },
  /** Kaydı iCloud'a yazar; `force` değilse dakikada birden sık yazmaz (son hali arka plana geçince yazılır). */
  save(text, force = false) {
    if (!isNative) return;
    pending = text;
    const now = Date.now();
    if (!force && now - lastWrite < MIN_GAP_MS) return;
    lastWrite = now;
    const value = pending; pending = null;
    CloudSave.set({ key: KEY, value }).catch(() => {});
  },
  /** Bekleyen son kaydı hemen yazar (uygulama arka plana geçerken). */
  flush() {
    if (pending != null) cloud.save(pending, true);
  },
};

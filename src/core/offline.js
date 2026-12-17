import { productionPerSec } from './economy.js';
import { offlineCapSec } from './perks.js';

export const OFFLINE_CAP_SEC = 8 * 3600;
/** Oyun kapalıyken üretimin yarısı (2026-12-18): tam üretim sekiz saatlik dönüş kazancıyla ilerlemeyi oyundan koparıyordu. */
export const OFFLINE_RATE = 0.5;

/** Oyun kapalıyken birikenler: en fazla 8 saat (Gece ile 12); saat geri alınmışsa 0. */
export function offlineEarnings(state, now) {
  const elapsed = (now - state.lastSeen) / 1000;
  if (!Number.isFinite(elapsed) || elapsed <= 0) return { seconds: 0, amount: 0 };
  const seconds = Math.min(elapsed, offlineCapSec(state));
  return { seconds, amount: OFFLINE_RATE * productionPerSec(state, { frenzy: false }) * seconds };
}

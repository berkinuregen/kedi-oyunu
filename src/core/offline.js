import { productionPerSec } from './economy.js';

export const OFFLINE_CAP_SEC = 8 * 3600;

/** Oyun kapalıyken birikenler: en fazla 8 saat; saat geri alınmışsa 0. */
export function offlineEarnings(state, now) {
  const elapsed = (now - state.lastSeen) / 1000;
  if (!Number.isFinite(elapsed) || elapsed <= 0) return { seconds: 0, amount: 0 };
  const seconds = Math.min(elapsed, OFFLINE_CAP_SEC);
  return { seconds, amount: productionPerSec(state, { frenzy: false }) * seconds };
}

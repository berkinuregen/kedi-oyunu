import { VENUES } from '../data/items.js';

export const VENUE_THRESHOLDS = { bahce: 5e4, kafe: 2e8, cati: 1e13, otel: 1e15 };

/**
 * Yeni açılan mekânı state'e işler. Cinsler artık buradan açılmaz (yalnızca Kedi Sepeti verir);
 * `breeds` alanı olay biçimi bozulmasın diye hep boş döner.
 */
export function checkUnlocks(state) {
  let venue = null;
  for (const v of VENUES) {
    const need = VENUE_THRESHOLDS[v];
    if (need !== undefined && state.totalEarned >= need && VENUES.indexOf(v) > VENUES.indexOf(state.venue)) {
      state.venue = v;
      venue = v;
    }
  }
  return { venue, breeds: [] };
}

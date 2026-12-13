import BREEDS from '../data/breeds.json';
import { VENUES } from '../data/items.js';

export const VENUE_THRESHOLDS = { bahce: 5e4, kafe: 2e8, cati: 1e13, otel: 1e17 };

/** Yeni açılan mekânı ve kedileri state'e işler, yalnızca yenileri döndürür. */
export function checkUnlocks(state) {
  let venue = null;
  for (const v of VENUES) {
    const need = VENUE_THRESHOLDS[v];
    if (need !== undefined && state.totalEarned >= need && VENUES.indexOf(v) > VENUES.indexOf(state.venue)) {
      state.venue = v;
      venue = v;
    }
  }
  const breeds = [];
  for (const b of BREEDS) {
    if (state.breeds.includes(b.id) || !isUnlocked(b.unlock, state)) continue;
    state.breeds.push(b.id);
    breeds.push(b.id);
  }
  return { venue, breeds };
}

function isUnlocked(unlock, state) {
  switch (unlock.type) {
    case 'start': return true;
    case 'item': return (state.items[unlock.value] || 0) > 0;
    case 'venue': return VENUES.includes(unlock.value) && VENUES.indexOf(state.venue) >= VENUES.indexOf(unlock.value); // henüz oyuna eklenmemiş mekân açmaz
    case 'earned': return state.totalEarned >= unlock.value;
    default: return false;
  }
}

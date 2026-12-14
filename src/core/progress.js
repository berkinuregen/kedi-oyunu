import { VENUES } from '../data/items.js';
import { renewTo } from './renew.js';

/**
 * Mekân fiyatları (mırlama). Eskiden kazanç eşiği (5e4, 2e8, 1e13, 1e15) kendiliğinden taşırdı; artık oyuncu
 * parasını ödeyip taşınır. Fiyat eski eşiğin yarısı: biriktirme süresi taşınmadan sonraki üretimi yarının altına düşürmesin.
 */
export const VENUE_PRICES = { bahce: 2.5e4, kafe: 1e8, cati: 5e12, otel: 5e14 };

/** Sıradaki mekân ya da (otelde) null. Mekânlar atlanmaz. */
export function nextVenue(state) {
  return VENUES[VENUES.indexOf(state.venue) + 1] ?? null;
}

export function venueCost(venue) {
  return VENUE_PRICES[venue];
}

/**
 * Parası yetiyorsa sıradaki mekâna taşır: fiyat düşülür, önceki mekânların eşyaları yenilenir
 * (harcanan geri verilir; kazanç sayılmaz). Taşınamazsa null.
 */
export function moveVenue(state) {
  const venue = nextVenue(state);
  if (!venue || state.purrs < venueCost(venue)) return null;
  state.purrs -= venueCost(venue);
  state.venue = venue;
  return { venue, breeds: [], refund: renewTo(state, venue) };
}

/**
 * Kendiliğinden açılan bir şey kalmadı (mekânlar satın alınır, cinsler sepetten gelir).
 * Olay biçimi bozulmasın diye aynı biçimde boş sonuç döner.
 */
export function checkUnlocks() {
  return { venue: null, breeds: [], refund: 0 };
}

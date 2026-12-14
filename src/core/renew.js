/** Mekân yenileme: yeni mekâna taşınınca önceki mekânların eşyaları sıfırlanır, harcanan geri verilir. */
import { ITEMS, ITEM_BY_ID, VENUES } from '../data/items.js';
import { itemCost } from './economy.js';
import { upgradeCost } from './upgrades.js';

/** Bir eşyaya harcanan toplam: `owned` adedin fiyatları + alınmış `tier` geliştirmenin fiyatları. */
export function spentOn(itemId, owned, tier) {
  const item = ITEM_BY_ID[itemId];
  let total = 0;
  for (let j = 0; j < owned; j++) total += itemCost(item, j);
  for (let t = 1; t <= tier; t++) total += upgradeCost(item, t);
  return total;
}

/**
 * `venue`'den önceki mekânlara ait bütün eşyaları 0'lar, harcananı mırlama olarak geri verir.
 * Geri ödeme kazanç sayılmaz (totalEarned / lifetimeEarned değişmez). Geri ödemeyi döndürür.
 */
export function renewTo(state, venue) {
  const limit = VENUES.indexOf(venue);
  let refund = 0;
  for (const item of ITEMS) {
    if (VENUES.indexOf(item.venue) >= limit) continue;
    const owned = state.items[item.id] || 0;
    const tier = state.upgrades?.[item.id] || 0;
    if (!owned && !tier) continue;
    refund += spentOn(item.id, owned, tier);
    state.items[item.id] = 0;
    if (state.upgrades) delete state.upgrades[item.id];
  }
  state.purrs += refund;
  return refund;
}

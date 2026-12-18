import { ITEMS, ITEM_BY_ID, VENUES } from '../data/items.js';
import { breedProdMult, pawMult, frenzyMult, tapMult } from './perks.js';

export const COST_GROWTH = 1.15;
export const MILESTONES = [25, 50, 100];

export function itemCost(item, owned) {
  return item.baseCost * COST_GROWTH ** owned;
}

/** n tanesinin toplam fiyatı (geometrik dizi): fiyat her alımda ×1,15. */
export function bulkCost(item, owned, n) {
  if (n <= 0) return 0;
  return item.baseCost * COST_GROWTH ** owned * (COST_GROWTH ** n - 1) / (COST_GROWTH - 1);
}

/** Bu mırlamayla en çok kaç tane alınır. */
export function maxAffordable(item, owned, purrs) {
  const first = itemCost(item, owned);
  if (!(purrs >= first)) return 0;
  let n = Math.floor(Math.log(purrs * (COST_GROWTH - 1) / first + 1) / Math.log(COST_GROWTH));
  // kayan nokta: sınırda bir eksik/fazla olabilir
  while (n > 0 && bulkCost(item, owned, n) > purrs) n -= 1;
  while (bulkCost(item, owned, n + 1) <= purrs) n += 1;
  return n;
}

/** Alım kipine göre adet: 1, 10 ya da 'max' (en az 1; yetmiyorsa 1 tanesinin fiyatı gösterilir). */
export function buyCount(item, owned, purrs, mode = 1) {
  return mode === 'max' ? Math.max(1, maxAffordable(item, owned, purrs)) : mode;
}

export function itemMultiplier(owned) {
  return 2 ** MILESTONES.filter((m) => owned >= m).length;
}

/** Koloni bonusu: büyümüş her kedi %2, büyüyen her yavru %1 üretim ekler. */
export function colonyMultiplier(state) {
  return 1 + 0.02 * (state.grownCats || 0) + 0.01 * (state.kittens?.length || 0);
}

/** Altın kedi coşkusunun varsayılan üretim çarpanı (Bulut ile ×7: perks.frenzyMult). */
export const FRENZY_MULT = 5;

/** Coşku sürüyor mu? (oyun saati lastSeen ile ölçülür) */
export function isFrenzy(state) {
  return state.lastSeen < state.frenzyUntil;
}

/** Eşyadan bağımsız çarpanlar: altın pati, başarım, cins, koloni, coşku. */
export function globalMultiplier(state, { frenzy = true } = {}) {
  return pawMult(state)
    * (1 + 0.02 * (state.achievements?.length || 0))
    * colonyMultiplier(state)
    * (1 + 0.05 * (state.dungeon?.collars?.length || 0)) // zindan tasmaları (dungeon.js COLLAR_BONUS)
    * breedProdMult(state) // cins bonusları (nadirlik × yıldız), bkz. perks.js
    * (frenzy && isFrenzy(state) ? frenzyMult(state) : 1);
}

export function productionPerSec(state, { frenzy = true } = {}) {
  let total = 0;
  for (const item of ITEMS) {
    const owned = state.items[item.id] || 0;
    total += owned * item.pps * itemMultiplier(owned) * 2 ** (state.upgrades?.[item.id] || 0);
  }
  return total * globalMultiplier(state, { frenzy });
}

/** Dokunuş: (2^seviye × altın pati çarpanı + üretimin %5'i) × Siyam (coşku dokunuşa girmez). */
export function tapValue(state) {
  return (2 ** state.tapLevel * pawMult(state) + 0.05 * productionPerSec(state, { frenzy: false }))
    * tapMult(state);
}

export function tapUpgradeCost(level) {
  return 100 * 5 ** level;
}

export function isVenueOpen(state, venue) {
  return VENUES.indexOf(venue) <= VENUES.indexOf(state.venue);
}

export function canBuyItem(state, itemId) {
  const item = ITEM_BY_ID[itemId];
  if (!item || item.venue !== state.venue) return false; // yalnızca güncel mekânın eşyaları satılır
  return state.purrs >= itemCost(item, state.items[itemId] || 0);
}

export function buyItem(state, itemId) {
  if (!canBuyItem(state, itemId)) return false;
  state.purrs -= itemCost(ITEM_BY_ID[itemId], state.items[itemId] || 0);
  if (state.purrs < 0) state.purrs = 0;
  state.items[itemId] = (state.items[itemId] || 0) + 1;
  return true;
}

export function buyTapUpgrade(state) {
  const cost = tapUpgradeCost(state.tapLevel);
  if (state.purrs < cost) return false;
  state.purrs -= cost;
  state.tapLevel += 1;
  return true;
}

export function earn(state, amount) {
  if (!(amount > 0)) return;
  state.purrs += amount;
  state.totalEarned += amount;
  state.lifetimeEarned = (state.lifetimeEarned || 0) + amount;
}

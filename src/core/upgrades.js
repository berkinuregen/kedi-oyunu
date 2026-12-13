import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { isVenueOpen } from './economy.js';

/** 4 kademe: `at` adet olunca açılır, fiyat = baseCost × mult, her kademe eşyayı ×2 yapar. */
export const UPGRADE_TIERS = [
  { at: 10, mult: 20 },
  { at: 25, mult: 200 },
  { at: 50, mult: 5000 },
  { at: 100, mult: 1e5 },
];

/** `tier` 1–4: satın alınacak kademenin numarası. */
export function upgradeCost(item, tier) {
  return item.baseCost * UPGRADE_TIERS[tier - 1].mult;
}

/** Açık mekânlardaki, adet eşiği geçilmiş, sıradaki kademeler; ucuzdan pahalıya. */
export function availableUpgrades(state) {
  const list = [];
  for (const item of ITEMS) {
    if (!isVenueOpen(state, item.venue)) continue;
    const tier = (state.upgrades?.[item.id] || 0) + 1;
    if (tier > UPGRADE_TIERS.length) continue;
    if ((state.items[item.id] || 0) < UPGRADE_TIERS[tier - 1].at) continue;
    list.push({ itemId: item.id, tier, cost: upgradeCost(item, tier) });
  }
  return list.sort((a, b) => a.cost - b.cost);
}

export function buyUpgrade(state, itemId) {
  if (!ITEM_BY_ID[itemId]) return false;
  const up = availableUpgrades(state).find((u) => u.itemId === itemId);
  if (!up || state.purrs < up.cost) return false;
  state.purrs -= up.cost;
  if (state.purrs < 0) state.purrs = 0;
  state.upgrades[itemId] = up.tier;
  return true;
}

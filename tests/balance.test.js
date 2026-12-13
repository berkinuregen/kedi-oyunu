import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import {
  itemCost, itemMultiplier, productionPerSec, tapValue, tapUpgradeCost,
  isVenueOpen, buyItem, buyTapUpgrade, earn,
} from '../src/core/economy.js';
import { availableUpgrades, buyUpgrade } from '../src/core/upgrades.js';
import { makeState } from './helpers.js';

const TAPS_PER_SEC = 2;
const THRESHOLDS = [['bahce', 5e4], ['kafe', 2e8]];

/** Saniyede 2 dokunan, her an en verimli hedefi (eşya, geliştirme, sevgi eli) bekleyip alan oyuncu. */
function simulate(maxMinutes) {
  const s = makeState();
  const unlockedAt = {};
  const dt = 0.1;
  for (let t = 0; t < maxMinutes * 60; t += dt) {
    earn(s, (productionPerSec(s) + TAPS_PER_SEC * tapValue(s)) * dt);
    for (const [venue, need] of THRESHOLDS) {
      if (!unlockedAt[venue] && s.totalEarned >= need) { s.venue = venue; unlockedAt[venue] = t / 60; }
    }
    // en iyi kazanç/fiyat oranlı hedef
    let best = null;
    for (const item of ITEMS) {
      if (!isVenueOpen(s, item.venue)) continue;
      const owned = s.items[item.id];
      const gain = (owned + 1) * item.pps * itemMultiplier(owned + 1) - owned * item.pps * itemMultiplier(owned);
      const cost = itemCost(item, owned);
      if (!best || gain / cost > best.ratio) best = { ratio: gain / cost, buy: () => buyItem(s, item.id) };
    }
    // geliştirme: eşyanın şimdiki üretimini ikiye katlar
    for (const up of availableUpgrades(s)) {
      const item = ITEMS.find((i) => i.id === up.itemId);
      const owned = s.items[item.id];
      const gain = owned * item.pps * itemMultiplier(owned) * 2 ** (s.upgrades[item.id] || 0);
      if (!best || gain / up.cost > best.ratio) best = { ratio: gain / up.cost, buy: () => buyUpgrade(s, up.itemId) };
    }
    const tapGain = TAPS_PER_SEC * 2 ** s.tapLevel;
    if (tapGain / tapUpgradeCost(s.tapLevel) > best.ratio) best = { buy: () => buyTapUpgrade(s) };
    while (best.buy()) { /* bekleyen hedef alınabildikçe al */ }
    if (unlockedAt.kafe) break;
  }
  return unlockedAt;
}

describe('oyun dengesi', () => {
  const result = simulate(400);
  it('bahçe 10–25 dakikada açılır', () => {
    expect(result.bahce).toBeGreaterThanOrEqual(10);
    expect(result.bahce).toBeLessThanOrEqual(25);
  });
  it('kafe 120–300 dakikada açılır', () => {
    expect(result.kafe).toBeGreaterThanOrEqual(120);
    expect(result.kafe).toBeLessThanOrEqual(300);
  });
});

import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import {
  itemCost, itemMultiplier, productionPerSec, tapValue, tapUpgradeCost,
  isVenueOpen, buyItem, buyTapUpgrade, earn,
} from '../src/core/economy.js';
import { makeState } from './helpers.js';

const TAPS_PER_SEC = 2;
const THRESHOLDS = [['bahce', 50_000], ['kafe', 50_000_000]];

/** Saniyede 2 dokunan, her an en verimli hedefi bekleyip alan oyuncu. */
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
    const tapGain = TAPS_PER_SEC * 2 ** s.tapLevel;
    if (tapGain / tapUpgradeCost(s.tapLevel) > best.ratio) best = { buy: () => buyTapUpgrade(s) };
    while (best.buy()) { /* bekleyen hedef alınabildikçe al */ }
    if (unlockedAt.kafe) break;
  }
  return unlockedAt;
}

describe('oyun dengesi', () => {
  const result = simulate(400);
  it('bahçe 8–20 dakikada açılır', () => {
    expect(result.bahce).toBeGreaterThanOrEqual(8);
    expect(result.bahce).toBeLessThanOrEqual(20);
  });
  it('kafe 90–300 dakikada açılır', () => {
    expect(result.kafe).toBeGreaterThanOrEqual(90);
    expect(result.kafe).toBeLessThanOrEqual(300);
  });
});

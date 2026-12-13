import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import {
  itemCost, itemMultiplier, productionPerSec, tapValue, tapUpgradeCost,
  canBuyItem, buyItem, buyTapUpgrade, earn,
} from '../src/core/economy.js';
import { makeState } from './helpers.js';

const bowl = ITEMS.find((i) => i.id === 'bowl');

describe('ekonomi', () => {
  it('fiyat taban × 1.15^adet', () => {
    expect(itemCost(bowl, 0)).toBe(15);
    expect(itemCost(bowl, 10)).toBeCloseTo(15 * 1.15 ** 10);
  });
  it('kilometre taşları 25/50/100 → ×2/×4/×8', () => {
    expect(itemMultiplier(24)).toBe(1);
    expect(itemMultiplier(25)).toBe(2);
    expect(itemMultiplier(50)).toBe(4);
    expect(itemMultiplier(100)).toBe(8);
  });
  it('saniyelik üretim kilometre taşlarını içerir', () => {
    const s = makeState({ items: { ...makeState().items, box: 3, bowl: 25 } });
    expect(productionPerSec(s)).toBeCloseTo(3 * 1 + 25 * 0.1 * 2);
  });
  it('dokunma değeri = 2^seviye + üretimin %5i', () => {
    expect(tapValue(makeState())).toBe(1);
    const s = makeState({ tapLevel: 2, items: { ...makeState().items, box: 100 } });
    // 100 kutu → 100 × 1 × 8 = 800/sn → 4 + 40
    expect(tapValue(s)).toBeCloseTo(4 + 0.05 * 800);
  });
  it('sevgi eli fiyatı 100 × 5^seviye', () => {
    expect(tapUpgradeCost(0)).toBe(100);
    expect(tapUpgradeCost(2)).toBe(2500);
  });
  it('art arda iki alımda para tam bir alımlıksa yalnızca bir alım olur', () => {
    const s = makeState({ purrs: 15 });
    expect(buyItem(s, 'bowl')).toBe(true);
    expect(buyItem(s, 'bowl')).toBe(false);
    expect(s.purrs).toBe(0);
    expect(s.items.bowl).toBe(1);
  });
  it('mekânı açılmamış eşya alınamaz', () => {
    const s = makeState({ purrs: 1e9 });
    expect(canBuyItem(s, 'cushion')).toBe(false);
    expect(buyItem(s, 'cushion')).toBe(false);
    s.venue = 'bahce';
    expect(buyItem(s, 'cushion')).toBe(true);
  });
  it('sevgi eli alınınca seviye artar ve para düşer', () => {
    const s = makeState({ purrs: 150 });
    expect(buyTapUpgrade(s)).toBe(true);
    expect(s.tapLevel).toBe(1);
    expect(s.purrs).toBe(50);
    expect(buyTapUpgrade(s)).toBe(false);
  });
  it('earn hem bakiyeyi hem toplamı artırır', () => {
    const s = makeState();
    earn(s, 12.5);
    expect(s.purrs).toBe(12.5);
    expect(s.totalEarned).toBe(12.5);
  });
  it('earn ömür boyu kazancı da artırır', () => {
    const s = makeState({ lifetimeEarned: 100 });
    earn(s, 12.5);
    expect(s.lifetimeEarned).toBe(112.5);
  });
});

import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import { spentOn, renewTo } from '../src/core/renew.js';
import { makeState } from './helpers.js';

const zeros = () => Object.fromEntries(ITEMS.map((i) => [i.id, 0]));
const sumCost = (base, n) => Array.from({ length: n }, (_, j) => base * 1.15 ** j).reduce((a, b) => a + b, 0);

describe('mekân yenileme', () => {
  it('spentOn adet ve geliştirme fiyatlarını toplar', () => {
    expect(spentOn('bowl', 0, 0)).toBe(0);
    expect(spentOn('bowl', 2, 0)).toBeCloseTo(15 + 15 * 1.15);
    expect(spentOn('bowl', 10, 1)).toBeCloseTo(sumCost(15, 10) + 15 * 20);
    expect(spentOn('bowl', 30, 2)).toBeCloseTo(sumCost(15, 30) + 15 * 20 + 15 * 200);
  });
  it('renewTo önceki mekânları 0lar, harcananı geri verir, kazanç sayaçları değişmez', () => {
    const s = makeState({ venue: 'bahce', purrs: 5, totalEarned: 6e4, lifetimeEarned: 6e4,
      items: { ...zeros(), bowl: 10, yarn: 3, cushion: 2, bowl_bahce: 4 }, upgrades: { bowl: 1 } });
    const refund = renewTo(s, 'bahce');
    expect(refund).toBeCloseTo(spentOn('bowl', 10, 1) + spentOn('yarn', 3, 0));
    expect(s.purrs).toBeCloseTo(5 + refund);
    expect([s.items.bowl, s.items.yarn, s.upgrades.bowl ?? 0]).toEqual([0, 0, 0]);
    expect([s.items.cushion, s.items.bowl_bahce]).toEqual([2, 4]);
    expect([s.totalEarned, s.lifetimeEarned]).toEqual([6e4, 6e4]);
  });
  it('kafeye geçerken bahçe sürümleri de sıfırlanır', () => {
    const s = makeState({ venue: 'kafe', items: { ...zeros(), bowl_bahce: 3, cushion: 1, counter: 2 } });
    const refund = renewTo(s, 'kafe');
    expect(refund).toBeCloseTo(spentOn('bowl_bahce', 3, 0) + spentOn('cushion', 1, 0));
    expect(s.items.counter).toBe(2);
  });
  it('sıfırlanacak eşya yoksa 0 döner', () => {
    const s = makeState({ venue: 'bahce', purrs: 7 });
    expect(renewTo(s, 'bahce')).toBe(0);
    expect(s.purrs).toBe(7);
  });
});

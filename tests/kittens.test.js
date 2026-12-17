import { describe, it, expect } from 'vitest';
import {
  KITTEN_EVERY, MAX_KITTENS, GROW_MS, shouldBirth, birthKitten, growKittens, kittenProgress, colonyMultiplier, passerbyBonus,
} from '../src/core/kittens.js';
import { productionPerSec } from '../src/core/economy.js';
import { makeState } from './helpers.js';

const T0 = 1_000_000;

describe('yavrular', () => {
  it('her 10. alımda yavru doğar', () => {
    expect(KITTEN_EVERY).toBe(10);
    expect(shouldBirth(9)).toBe(false);
    expect(shouldBirth(10)).toBe(true);
    expect(shouldBirth(20)).toBe(true);
    expect(shouldBirth(0)).toBe(false);
  });
  it('aynı anda en fazla 3 yavru büyür', () => {
    const s = makeState({ kittens: [], grownCats: 0 });
    expect(MAX_KITTENS).toBe(3);
    for (let i = 0; i < 3; i++) expect(birthKitten(s, 'sarman', T0)).toEqual({ breed: 'sarman', born: T0 });
    expect(birthKitten(s, 'sarman', T0)).toBeNull();
    expect(s.kittens).toHaveLength(3);
  });
  it('1 saatte büyür; büyüme oranı 0→1', () => {
    expect(GROW_MS).toBe(3600 * 1000);
    const k = { breed: 'siyah', born: T0 };
    expect(kittenProgress(k, T0)).toBe(0);
    expect(kittenProgress(k, T0 + GROW_MS / 2)).toBeCloseTo(0.5);
    expect(kittenProgress(k, T0 + 2 * GROW_MS)).toBe(1);
    expect(kittenProgress(k, T0 - 5000)).toBe(0);
  });
  it('büyüyen yavru koloniye katılır', () => {
    const s = makeState({ kittens: [{ breed: 'siyah', born: T0 }, { breed: 'sarman', born: T0 + GROW_MS }], grownCats: 2 });
    expect(growKittens(s, T0 + GROW_MS)).toEqual([{ breed: 'siyah', born: T0 }]);
    expect(s.kittens).toEqual([{ breed: 'sarman', born: T0 + GROW_MS }]);
    expect(s.grownCats).toBe(3);
  });
  it('koloni üretimi artırır: yetişkin başına %2, yavru başına %1', () => {
    const s = makeState({ kittens: [{ breed: 'a', born: 0 }], grownCats: 5, items: { ...makeState().items, box: 10 } });
    expect(colonyMultiplier(s)).toBeCloseTo(1.11);
    expect(productionPerSec(s)).toBeCloseTo(10 * 1.11 * 1.03); // + tek cins %3
  });
  it('poşetli yoldan geçen 60 saniyelik üretim kadar (en az 25) mırlama getirir', () => {
    expect(passerbyBonus(makeState())).toBe(25);
    expect(passerbyBonus(makeState({ items: { ...makeState().items, box: 10 } }))).toBeCloseTo(600 * 1.03);
  });
});

describe('yoldan geçen ödülü', () => {
  it('coşkudan etkilenmez', () => {
    const s = makeState({ items: { ...makeState().items, box: 10 } });
    const normal = passerbyBonus(s);
    expect(passerbyBonus({ ...s, frenzyUntil: s.lastSeen + 30_000 })).toBeCloseTo(normal);
  });
});

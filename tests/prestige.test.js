import { describe, it, expect } from 'vitest';
import { pawsTotal, pawsAvailable, adopt, nextPawAt } from '../src/core/prestige.js';
import { makeState } from './helpers.js';

describe('altın pati formülü', () => {
  it('küp kök: 1e9 → 1, 8e9 → 2', () => {
    expect(pawsTotal(1e9)).toBe(1);
    expect(pawsTotal(8e9)).toBe(2);
    expect(pawsTotal(0)).toBe(0);
    expect(pawsTotal(9e8)).toBe(0);
  });
  it('çok büyük sayıda sonlu kalır', () => {
    expect(Number.isFinite(pawsTotal(1e30))).toBe(true);
    expect(pawsTotal(1e30)).toBe(1e7);
    expect(Number.isFinite(pawsTotal(Infinity))).toBe(true);
    expect(pawsTotal(NaN)).toBe(0);
  });
  it('alınabilir = toplam − alınmış', () => {
    expect(pawsAvailable(makeState({ lifetimeEarned: 27e9, paws: 1 }))).toBe(2);
    expect(pawsAvailable(makeState({ lifetimeEarned: 1e9, paws: 5 }))).toBe(0);
  });
  it('sonraki pati için gereken ömür boyu kazancı verir', () => {
    expect(nextPawAt(makeState({ lifetimeEarned: 1e9, paws: 1 }))).toBe(8e9);
  });
});

describe('sahiplendirme', () => {
  const rich = () => makeState({
    purrs: 5e9, totalEarned: 5e9, lifetimeEarned: 27e9, paws: 1, tapLevel: 4, venue: 'kafe',
    items: { ...makeState().items, box: 30, bowl: 3 }, upgrades: { box: 2 },
    breeds: ['sarman', 'tekir'], kittens: [{ breed: 'sarman', born: 5 }], grownCats: 3,
    achievements: ['a', 'b'], daily: { lastDay: '2026-12-14', streak: 4 },
    settings: { sound: false, lang: 'en' }, stats: { taps: 9, passerby: 1, golden: 2, kittensBorn: 3, adoptions: 1 },
  });
  it('sepet: paid 0 olur; yıldız, pity, bedava sepet, legacyAdult korunur', () => {
    const s = rich();
    s.stars = { sarman: 3, tekir: 1 }; s.basket = { paid: 6, free: 2, pity: 5 }; s.legacyAdult = ['sarman'];
    adopt(s, 1000);
    expect(s.basket).toEqual({ paid: 0, free: 2, pity: 5 });
    expect(s.stars).toEqual({ sarman: 3, tekir: 1 });
    expect(s.legacyAdult).toEqual(['sarman']);
  });
  it('0 alınabilirken hiçbir şey yapmaz', () => {
    const s = makeState({ purrs: 5, totalEarned: 5, lifetimeEarned: 5e8 });
    const before = JSON.stringify(s);
    expect(adopt(s, 1000)).toBe(0);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('sıfırlananlar sıfırlanır', () => {
    const s = rich();
    expect(adopt(s, 1000)).toBe(2);
    expect(s.purrs).toBe(0);
    expect(s.totalEarned).toBe(0);
    expect(Object.values(s.items).every((v) => v === 0)).toBe(true);
    expect(s.upgrades).toEqual({});
    expect(s.tapLevel).toBe(0);
    expect(s.venue).toBe('sokak');
    expect(s.kittens).toEqual([]);
  });
  it('kalanlar kalır, pati ve sayaç artar', () => {
    const s = rich();
    adopt(s, 1000);
    expect(s.paws).toBe(3);
    expect(s.lifetimeEarned).toBe(27e9);
    expect(s.breeds).toEqual(['sarman', 'tekir']);
    expect(s.grownCats).toBe(3);
    expect(s.achievements).toEqual(['a', 'b']);
    expect(s.daily).toEqual({ lastDay: '2026-12-14', streak: 4 });
    expect(s.settings).toEqual({ sound: false, lang: 'en' });
    expect(s.stats.adoptions).toBe(2);
    expect(s.stats.taps).toBe(9);
  });
  it('bonusPaws sahiplendirmede korunur ve alınabilir hesabına girmez', () => {
    const s = rich();
    s.bonusPaws = 1; s.paws = 2; // 1 kazanılmış + 1 hediye; toplam kazanılabilir 3
    expect(pawsAvailable(s)).toBe(2);
    expect(adopt(s, 1000)).toBe(2);
    expect(s.bonusPaws).toBe(1);
    expect(s.paws).toBe(4);
    expect(pawsAvailable(s)).toBe(0);
  });
  it('hemen ardından ikinci sahiplendirme 0 döner', () => {
    const s = rich();
    adopt(s, 1000);
    expect(adopt(s, 2000)).toBe(0);
    expect(s.paws).toBe(3);
  });
  it('adopt yeni eşyaları da sıfırlar', () => {
    const s = makeState({ venue: 'otel', lifetimeEarned: 8e9, items: { ...makeState().items, bowl_otel: 3, suite: 2 }, upgrades: { bowl_otel: 1 } });
    expect(adopt(s, 1000)).toBeGreaterThan(0);
    expect(Object.keys(s.items)).toHaveLength(45);
    expect(Object.values(s.items).every((n) => n === 0)).toBe(true);
    expect(s.upgrades).toEqual({});
    expect(s.venue).toBe('sokak');
  });
});


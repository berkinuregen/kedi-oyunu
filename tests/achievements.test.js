import { describe, it, expect } from 'vitest';
import { ACHIEVEMENTS, checkAchievements } from '../src/core/achievements.js';
import { productionPerSec } from '../src/core/economy.js';
import { deserialize, serialize } from '../src/core/state.js';
import { makeState } from './helpers.js';
import { itemsOfVenue } from '../src/data/items.js';

const won = (over) => checkAchievements(makeState(over));

describe('başarımlar', () => {
  it('26 başarım var, kimlikler benzersiz', () => {
    expect(ACHIEVEMENTS).toHaveLength(26);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(26);
  });
  it('her küme için bir başarım tetiklenir', () => {
    expect(won({ stats: { taps: 100, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0 } })).toContain('taps100');
    expect(won({ items: { ...makeState().items, box: 50 } })).toContain('own50');
    expect(won({ venue: 'kafe' })).toEqual(expect.arrayContaining(['venueBahce', 'venueKafe']));
    expect(won({ grownCats: 5 })).toContain('grown5');
    expect(won({ paws: 10 })).toContain('paws10');
    expect(won({ stats: { taps: 0, passerby: 10, golden: 10, kittensBorn: 1, adoptions: 1 } }))
      .toEqual(expect.arrayContaining(['passerby10', 'golden10', 'kitten1', 'adopt1']));
    expect(won({ daily: { lastDay: 'x', streak: 7 } })).toContain('streak7');
    expect(won({ upgrades: { box: 1 } })).toContain('upgrade1');
    expect(won({ tapLevel: 10 })).toContain('tapLevel10');
  });
  it('her eşyadan bir tane: otelde 15 eşyanın hepsi', () => {
    const all = (v) => ({ ...makeState().items, ...Object.fromEntries(itemsOfVenue(v).map((i) => [i.id, 1])) });
    expect(won({ venue: 'otel', items: all('otel') })).toContain('allItems');
    expect(won({ venue: 'otel', items: { ...all('otel'), bowl_otel: 0 } })).not.toContain('allItems');
    expect(won({ venue: 'kafe', items: all('kafe') })).not.toContain('allItems');
  });
  it('efsane cins ve 10 sepet başarımları', () => {
    expect(won({ breeds: ['sarman', 'altin'] })).toContain('legend1');
    expect(won({ breeds: ['sarman', 'siyam'] })).not.toContain('legend1');
    expect(won({ stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0, baskets: 10 } })).toContain('baskets10');
    expect(won({ stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0, baskets: 9 } })).not.toContain('baskets10');
  });
  it('hiçbir şey yokken kazanılan yok', () => {
    expect(won({})).toEqual([]);
  });
  it('aynı başarım iki kez verilmez', () => {
    const s = makeState({ tapLevel: 10 });
    expect(checkAchievements(s)).toEqual(['tapLevel10']);
    expect(checkAchievements(s)).toEqual([]);
    expect(s.achievements).toEqual(['tapLevel10']);
  });
  it('her başarım üretimi %2 artırır', () => {
    const s = makeState({ items: { ...makeState().items, bowl: 10 } });
    const before = productionPerSec(s);
    s.achievements = ['taps100', 'taps1000'];
    expect(productionPerSec(s)).toBeCloseTo(before * 1.04, 9);
  });
  it('deserialize bilinmeyen başarım kimliğini atar', () => {
    const s = makeState({ achievements: ['taps100', 'yok-boyle-bir-sey'] });
    const r = deserialize(serialize(s), 0);
    expect(r.state.achievements).toEqual(['taps100']);
  });
});

import { describe, it, expect } from 'vitest';
import BREEDS from '../src/data/breeds.json';
import { ITEMS } from '../src/data/items.js';
import { checkUnlocks, VENUE_THRESHOLDS } from '../src/core/progress.js';
import { makeState } from './helpers.js';

describe('ilerleme', () => {
  it('mekân eşikleri spec/plan değerleriyle aynı (sessizce kaymasın)', () => {
    expect(VENUE_THRESHOLDS).toEqual({ bahce: 5e4, kafe: 2e8, cati: 1e13, otel: 1e15 });
  });
  it('her eşyanın ilk alımı en çok bir kedi açar', () => {
    for (const item of ITEMS) {
      expect(BREEDS.filter((b) => b.unlock.type === 'item' && b.unlock.value === item.id).length).toBeLessThanOrEqual(1);
    }
  });
  it('49 999 → sokakta kalır', () => {
    const s = makeState({ totalEarned: 49_999 });
    expect(checkUnlocks(s)).toEqual({ venue: null, breeds: [] });
    expect(s.venue).toBe('sokak');
  });
  it('50 000 → bahçeye taşınır ve rus mavisi açılır, ikinci çağrı tekrar etmez', () => {
    const s = makeState({ totalEarned: 50_000 });
    expect(checkUnlocks(s)).toEqual({ venue: 'bahce', breeds: ['rusmavisi'] });
    expect(s.venue).toBe('bahce');
    expect(s.breeds).toContain('rusmavisi');
    expect(checkUnlocks(s)).toEqual({ venue: null, breeds: [] });
  });
  it('ilk kutu alımından sonra tekir açılır', () => {
    const s = makeState();
    s.items.box = 1;
    expect(checkUnlocks(s).breeds).toEqual(['tekir']);
  });
  it('2e8 → kafe ve duman; ara mekân atlanmaz', () => {
    const s = makeState({ totalEarned: 2e8 });
    const r = checkUnlocks(s);
    expect(r.venue).toBe('kafe');
    expect(r.breeds).toEqual(expect.arrayContaining(['rusmavisi', 'duman', 'lila']));
    expect(s.venue).toBe('kafe');
  });
  it('kafe eşiği 2e8: altında bahçede kalır', () => {
    const s = makeState({ totalEarned: 1.99e8 });
    checkUnlocks(s);
    expect(s.venue).toBe('bahce');
  });
  it('gece ve kraliyet, çatı katı ve otelden önce açılmaz; sonra açılır', () => {
    const s = makeState({ totalEarned: 9.9e12 });
    checkUnlocks(s);
    expect(s.venue).toBe('kafe');
    expect(s.breeds).not.toContain('gece');
    s.totalEarned = 1e13;
    expect(checkUnlocks(s).venue).toBe('cati');
    expect(s.breeds).toContain('gece');
    expect(s.breeds).not.toContain('kraliyet');
    s.totalEarned = 1e17;
    expect(checkUnlocks(s).venue).toBe('otel');
    expect(s.breeds).toContain('kraliyet');
  });
});

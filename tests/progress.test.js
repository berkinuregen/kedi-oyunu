import { describe, it, expect } from 'vitest';
import { checkUnlocks, VENUE_THRESHOLDS } from '../src/core/progress.js';
import { makeState } from './helpers.js';
import { ITEMS } from '../src/data/items.js';
import { spentOn } from '../src/core/renew.js';

describe('ilerleme', () => {
  it('mekân eşikleri spec/plan değerleriyle aynı (sessizce kaymasın)', () => {
    expect(VENUE_THRESHOLDS).toEqual({ bahce: 5e4, kafe: 2e8, cati: 1e13, otel: 1e15 });
  });
  it('49 999 → sokakta kalır', () => {
    const s = makeState({ totalEarned: 49_999 });
    expect(checkUnlocks(s)).toEqual({ venue: null, breeds: [], refund: 0 });
    expect(s.venue).toBe('sokak');
  });
  it('50 000 → bahçeye taşınır, cins açılmaz, ikinci çağrı tekrar etmez', () => {
    const s = makeState({ totalEarned: 50_000 });
    expect(checkUnlocks(s)).toEqual({ venue: 'bahce', breeds: [], refund: 0 });
    expect(s.venue).toBe('bahce');
    expect(s.breeds).toEqual(['sarman']);
    expect(checkUnlocks(s)).toEqual({ venue: null, breeds: [], refund: 0 });
  });
  it('eşya alımı ya da kazanç artık cins açmaz (cinsler yalnızca sepetten gelir)', () => {
    const s = makeState({ totalEarned: 1e17 });
    s.items.box = 5; s.items.bowl = 5;
    checkUnlocks(s);
    expect(s.breeds).toEqual(['sarman']);
  });
  it('2e8 → kafe; ara mekân atlanmaz', () => {
    const s = makeState({ totalEarned: 2e8 });
    expect(checkUnlocks(s).venue).toBe('kafe');
    expect(s.venue).toBe('kafe');
  });
  it('kafe eşiği 2e8: altında bahçede kalır', () => {
    const s = makeState({ totalEarned: 1.99e8 });
    checkUnlocks(s);
    expect(s.venue).toBe('bahce');
  });
  it('çatı katı 1e13, otel 1e15', () => {
    const s = makeState({ totalEarned: 9.9e12 });
    checkUnlocks(s);
    expect(s.venue).toBe('kafe');
    s.totalEarned = 1e13;
    expect(checkUnlocks(s).venue).toBe('cati');
    s.totalEarned = 1e17;
    expect(checkUnlocks(s).venue).toBe('otel');
  });
  it('checkUnlocks iki eşiği birden geçince tek geri ödeme', () => {
    const items = { ...Object.fromEntries(ITEMS.map((i) => [i.id, 0])), bowl: 5, cushion: 4 };
    const s = makeState({ totalEarned: 3e8, items });
    const r = checkUnlocks(s);
    expect(r.venue).toBe('kafe');
    expect(r.refund).toBeCloseTo(spentOn('bowl', 5, 0) + spentOn('cushion', 4, 0));
    expect([s.items.bowl, s.items.cushion]).toEqual([0, 0]);
    expect(checkUnlocks(s).refund).toBe(0);
  });
});

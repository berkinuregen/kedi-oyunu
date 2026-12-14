import { describe, it, expect } from 'vitest';
import { checkUnlocks, nextVenue, venueCost, moveVenue, VENUE_PRICES } from '../src/core/progress.js';
import { makeState } from './helpers.js';
import { ITEMS } from '../src/data/items.js';
import { spentOn } from '../src/core/renew.js';

describe('ilerleme', () => {
  it('mekân fiyatları eski eşiklerin yarısı (sessizce kaymasın)', () => {
    expect(VENUE_PRICES).toEqual({ bahce: 2.5e4, kafe: 1e8, cati: 5e12, otel: 5e14 });
    expect(venueCost('bahce')).toBe(2.5e4);
    expect(venueCost('otel')).toBe(5e14);
  });
  it('kazanç eşiği geçilse de kendiliğinden taşınılmaz', () => {
    const s = makeState({ totalEarned: 1e17, purrs: 1e17 });
    expect(checkUnlocks(s)).toEqual({ venue: null, breeds: [], refund: 0 });
    expect(s.venue).toBe('sokak');
  });
  it('sıradaki mekân sırayla gelir; otelde yok', () => {
    expect(nextVenue(makeState())).toBe('bahce');
    expect(nextVenue(makeState({ venue: 'kafe' }))).toBe('cati');
    expect(nextVenue(makeState({ venue: 'otel' }))).toBeNull();
  });
  it('mırlama yetmezse taşınılmaz, hiçbir şey değişmez', () => {
    const s = makeState({ purrs: 24_999 });
    expect(moveVenue(s)).toBeNull();
    expect([s.venue, s.purrs]).toEqual(['sokak', 24_999]);
  });
  it('parası ödenince bir sonraki mekâna taşınır (atlamaz), fiyat düşülür', () => {
    const s = makeState({ purrs: 3e8 });
    expect(moveVenue(s)).toEqual({ venue: 'bahce', breeds: [], refund: 0 });
    expect(s.venue).toBe('bahce');
    expect(s.purrs).toBe(3e8 - 2.5e4);
    expect(moveVenue(s).venue).toBe('kafe');
    expect(s.purrs).toBe(3e8 - 2.5e4 - 1e8);
    expect(s.breeds).toEqual(['sarman']);
  });
  it('taşınınca eski eşyalar yenilenir, harcanan geri verilir; kazanç sayaçları artmaz', () => {
    const items = { ...Object.fromEntries(ITEMS.map((i) => [i.id, 0])), bowl: 5, box: 4 };
    const s = makeState({ purrs: 3e4, totalEarned: 3e4, lifetimeEarned: 3e4, items });
    const r = moveVenue(s);
    const refund = spentOn('bowl', 5, 0) + spentOn('box', 4, 0);
    expect(r.refund).toBeCloseTo(refund);
    expect(s.purrs).toBeCloseTo(3e4 - 2.5e4 + refund);
    expect([s.items.bowl, s.items.box]).toEqual([0, 0]);
    expect([s.totalEarned, s.lifetimeEarned]).toEqual([3e4, 3e4]);
  });
});

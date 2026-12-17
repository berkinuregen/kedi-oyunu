import { describe, it, expect } from 'vitest';
import { offlineEarnings } from '../src/core/offline.js';
import { makeState } from './helpers.js';

const HOUR = 3600 * 1000;
const tenPerSec = () => makeState({ items: { ...makeState().items, box: 10 }, breeds: [], lastSeen: 1_000_000 });

describe('offline kazanç', () => {
  it('2 saat, 10/sn → 36 000 (yarı hız)', () => {
    expect(offlineEarnings(tenPerSec(), 1_000_000 + 2 * HOUR)).toEqual({ seconds: 7200, amount: 36_000 }) // üretimin yarısı;
  });
  it('3 gün → 8 saatle sınırlı', () => {
    expect(offlineEarnings(tenPerSec(), 1_000_000 + 72 * HOUR)).toEqual({ seconds: 28_800, amount: 144_000 });
  });
  it('saat geri alınmışsa kazanç yok', () => {
    expect(offlineEarnings(tenPerSec(), 1_000_000 - HOUR)).toEqual({ seconds: 0, amount: 0 });
  });
  it('lastSeen bozuksa kazanç yok', () => {
    const s = tenPerSec(); s.lastSeen = NaN;
    expect(offlineEarnings(s, 1_000_000)).toEqual({ seconds: 0, amount: 0 });
  });
  it('altın kedi coşkusu çevrimdışı süreye uygulanmaz', () => {
    const s = tenPerSec(); s.frenzyUntil = s.lastSeen + 10 * HOUR;
    expect(offlineEarnings(s, 1_000_000 + 2 * HOUR).amount).toBe(36_000);
  });
});

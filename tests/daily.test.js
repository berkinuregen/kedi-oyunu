import { describe, it, expect } from 'vitest';
import { dayKey, claimDaily, dailyPreview, DAILY_MINUTES } from '../src/core/daily.js';
import { productionPerSec } from '../src/core/economy.js';
import { pawsAvailable } from '../src/core/prestige.js';
import { makeState } from './helpers.js';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 5, 10, 12, 0, 0);

describe('dayKey', () => {
  it('saat dilimine göre yerel günü verir', () => {
    const t = Date.UTC(2026, 5, 10, 22, 30); // UTC 22:30
    expect(dayKey(t, 0)).toBe('2026-06-10');
    expect(dayKey(t, -180)).toBe('2026-06-11'); // UTC+3: ertesi gün 01:30
    expect(dayKey(t, 300)).toBe('2026-06-10');
  });
});

describe('günlük ödül', () => {
  it('ilk gün seri 1, miktar 5 dakikalık üretim (en az 100)', () => {
    const s = makeState({ items: { ...makeState().items, box: 10 } });
    const pps = productionPerSec(s, { frenzy: false });
    const r = claimDaily(s, T0);
    expect(r.day).toBe(1);
    expect(r.paw).toBe(0);
    expect(r.amount).toBe(Math.max(100, Math.floor(pps * 60 * DAILY_MINUTES[0])));
    expect(s.daily.streak).toBe(1);
    expect(s.purrs).toBe(r.amount);
  });

  it('üretim yokken en az 100 verir', () => {
    expect(claimDaily(makeState(), T0).amount).toBe(100);
  });

  it('Kedi Coşkusu ödülü şişirmez', () => {
    const items = { ...makeState().items, box: 10 };
    const a = dailyPreview(makeState({ items }), T0).amount;
    const b = dailyPreview(makeState({ items, frenzyUntil: T0 + 99999 }), T0).amount;
    expect(b).toBe(a);
  });

  it('ertesi gün seri 2', () => {
    const s = makeState();
    claimDaily(s, T0);
    expect(claimDaily(s, T0 + DAY).day).toBe(2);
  });

  it('aynı gün ikinci çağrı null, durum değişmez', () => {
    const s = makeState();
    claimDaily(s, T0);
    const purrs = s.purrs;
    expect(claimDaily(s, T0 + 3600_000)).toBeNull();
    expect(s.purrs).toBe(purrs);
    expect(s.daily.streak).toBe(1);
  });

  it('bir gün atlanınca seri 1e döner', () => {
    const s = makeState();
    claimDaily(s, T0);
    claimDaily(s, T0 + DAY);
    expect(claimDaily(s, T0 + 3 * DAY).day).toBe(1);
  });

  it('saat geri alınırsa ödül yok, seri korunur', () => {
    const s = makeState();
    claimDaily(s, T0);
    claimDaily(s, T0 + DAY);
    expect(claimDaily(s, T0 - 5 * DAY)).toBeNull();
    expect(s.daily).toEqual({ lastDay: dayKey(T0 + DAY), streak: 2 });
  });

  it('7. gün +1 altın pati, 8. gün seri 1', () => {
    const s = makeState();
    for (let i = 0; i < 6; i++) expect(claimDaily(s, T0 + i * DAY).paw).toBe(0);
    const r = claimDaily(s, T0 + 6 * DAY);
    expect(r.day).toBe(7);
    expect(r.paw).toBe(1);
    expect(s.paws).toBe(1);
    expect(claimDaily(s, T0 + 7 * DAY).day).toBe(1);
  });

  it('7. gün +1 bedava sepet verir, diğer günler vermez', () => {
    const s = makeState();
    for (let d = 0; d < 6; d++) claimDaily(s, T0 + d * DAY);
    expect(s.basket.free).toBe(0);
    expect(claimDaily(s, T0 + 6 * DAY).day).toBe(7);
    expect(s.basket.free).toBe(1);
  });
  it('7. gün patisi bekleyen pati sayısını korur', () => {
    const s = makeState({ lifetimeEarned: 2.5e11, paws: 5, daily: { lastDay: dayKey(T0 + 5 * DAY), streak: 6 } });
    expect(pawsAvailable(s)).toBe(1);
    expect(claimDaily(s, T0 + 6 * DAY).paw).toBe(1);
    expect(s.paws).toBe(6);
    expect(s.bonusPaws).toBe(1);
    expect(s.lifetimeEarned).toBeGreaterThanOrEqual(2.5e11);
    expect(s.lifetimeEarned).toBeLessThan(2.6e11); // şişirilmez (ödül mırlaması dışında)
    expect(pawsAvailable(s)).toBe(1);
  });
});

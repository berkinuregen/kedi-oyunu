import { describe, it, expect } from 'vitest';
import { createTapRate, TAP_WINDOW_MS } from '../src/core/tapRate.js';

describe('anlık dokunuş hızı', () => {
  it('pencere 1,5 sn', () => expect(TAP_WINDOW_MS).toBe(1500));
  it('dokunuş yoksa 0', () => expect(createTapRate().perSec(0)).toBe(0));
  it('son 1,5 sn içindeki mırlamayı saniyeye çevirir', () => {
    const r = createTapRate();
    for (let i = 0; i < 6; i++) r.add(10, i * 250); // 0..1250 ms: saniyede 4 dokunuş × 10
    expect(r.perSec(1250)).toBeCloseTo(60 / 1.5);
  });
  it('hız artınca değer artar', () => {
    const slow = createTapRate();
    const fast = createTapRate();
    for (let i = 0; i < 3; i++) slow.add(1, i * 500);
    for (let i = 0; i < 12; i++) fast.add(1, i * 125);
    expect(fast.perSec(1400)).toBeGreaterThan(slow.perSec(1400) * 3);
  });
  it('pencereden çıkan dokunuşlar düşer; bırakınca 0 olur', () => {
    const r = createTapRate();
    r.add(5, 0); r.add(5, 1000);
    expect(r.perSec(1400)).toBeCloseTo(10 / 1.5);
    expect(r.perSec(2000)).toBeCloseTo(5 / 1.5);
    expect(r.perSec(2600)).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import { ITEMS, ITEM_BY_ID, VENUES, itemsOfVenue, RENEW_EFF } from '../src/data/items.js';

const own = (v) => itemsOfVenue(v).filter((i) => i.base === i.id);
const renewed = (v) => itemsOfVenue(v).filter((i) => i.base !== i.id);

describe('mekân eşyaları', () => {
  it('mekân başına eşya sayısı 3/6/9/12/15', () => {
    expect(VENUES.map((v) => itemsOfVenue(v).length)).toEqual([3, 6, 9, 12, 15]);
    expect(ITEMS.length).toBe(45);
    expect(Object.keys(ITEM_BY_ID).length).toBe(45);
  });
  it('her yenilenmiş eşyanın kökü önceki bir mekânda', () => {
    for (const i of ITEMS.filter((x) => x.base !== x.id)) {
      expect(i.id).toBe(`${i.base}_${i.venue}`);
      expect(VENUES.indexOf(ITEM_BY_ID[i.base].venue)).toBeLessThan(VENUES.indexOf(i.venue));
    }
  });
  it('yenilenmiş eşyalar mekânın kendi eşyalarından ucuz, köken sırasını korur', () => {
    const order = ITEMS.filter((i) => i.base === i.id).map((i) => i.id);
    for (const v of VENUES.slice(1)) {
      const cheapestOwn = Math.min(...own(v).map((i) => i.baseCost));
      expect(Math.max(...renewed(v).map((i) => i.baseCost))).toBeLessThan(cheapestOwn);
      const costs = [...renewed(v)].sort((a, b) => order.indexOf(a.base) - order.indexOf(b.base)).map((i) => i.baseCost);
      expect(costs).toEqual([...costs].sort((a, b) => a - b));
    }
  });
  it('yenilenmiş eşyanın verimi kökü ile mekânın en ucuz kendi eşyası arasında (× RENEW_EFF)', () => {
    for (const v of VENUES.slice(1)) {
      const first = own(v).reduce((a, b) => (b.baseCost < a.baseCost ? b : a));
      for (const r of renewed(v)) {
        const root = ITEM_BY_ID[r.base];
        const [lo, hi] = [first.pps / first.baseCost, root.pps / root.baseCost].sort((a, b) => a - b);
        const eff = r.pps / r.baseCost / RENEW_EFF;
        expect(eff).toBeGreaterThanOrEqual(lo * 0.99);
        expect(eff).toBeLessThanOrEqual(hi * 1.01);
      }
    }
  });
  it('itemsOfVenue ucuzdan pahalıya', () => {
    for (const v of VENUES) {
      const c = itemsOfVenue(v).map((i) => i.baseCost);
      expect(c).toEqual([...c].sort((a, b) => a - b));
    }
  });
});

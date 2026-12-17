import { describe, it, expect } from 'vitest';
import BREEDS from '../src/data/breeds.json';
import { ITEMS } from '../src/data/items.js';
import {
  RARITIES, RARITY_WEIGHTS, basketPool, basketOdds, basketPrice, rollBasket, applyRoll,
  openBasket, breedScale, grantFreeBaskets, totalStars, PRICE_FLOOR, PRICE_SECONDS, PRICE_GROWTH,
} from '../src/core/basket.js';
import { productionPerSec } from '../src/core/economy.js';
import { makeState } from './helpers.js';

/** Tohumlu rastgele sayı üreteci (mulberry32): aynı tohum, aynı dizi. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const fixed = (v) => () => v;
const ids = (arr) => arr.slice().sort();

describe('havuz', () => {
  it('sokakta 6 cins: sarman, siyah, tekir, kızıl, krem, siyam', () => {
    expect(ids(basketPool(makeState()))).toEqual(ids(['sarman', 'siyah', 'tekir', 'kizil', 'krem', 'siyam']));
  });
  it('otelde bütün 17 cins havuzda', () => {
    expect(basketPool(makeState({ venue: 'otel' }))).toHaveLength(17);
    expect(BREEDS).toHaveLength(17);
  });
  it('havuz mekânla büyür, geri küçülmez', () => {
    const n = ['sokak', 'bahce', 'kafe', 'cati', 'otel'].map((v) => basketPool(makeState({ venue: v })).length);
    expect(n).toEqual([6, 10, 13, 15, 17]);
  });
  it('nadirlik ağırlıkları 60/28/10/2', () => {
    expect(RARITIES).toEqual(['yaygin', 'nadir', 'epik', 'efsane']);
    expect(RARITY_WEIGHTS).toEqual({ yaygin: 60, nadir: 28, epik: 10, efsane: 2 });
  });
});

describe('oranlar', () => {
  it('sokakta yalnızca yaygın ve nadir: 60/88 ve 28/88, epik/efsane 0', () => {
    const o = basketOdds(makeState());
    expect(o.yaygin).toBeCloseTo(60 / 88);
    expect(o.nadir).toBeCloseTo(28 / 88);
    expect(o.epik).toBe(0);
    expect(o.efsane).toBe(0);
  });
  it('toplam her zaman 1', () => {
    for (const v of ['sokak', 'bahce', 'kafe', 'cati', 'otel']) {
      const sum = Object.values(basketOdds(makeState({ venue: v }))).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
  });
  it('otelde tam oranlar 60/28/10/2 yüzde', () => {
    const o = basketOdds(makeState({ venue: 'otel' }));
    expect(o.yaygin).toBeCloseTo(0.6);
    expect(o.efsane).toBeCloseTo(0.02);
  });
  it('100 000 tohumlu çekilişte nadirlik sıklığı gösterilen orana ±%1 yakın', () => {
    for (const venue of ['sokak', 'kafe', 'otel']) {
      const s = makeState({ venue });
      const odds = basketOdds(s);
      const rng = seeded(12345);
      const count = { yaygin: 0, nadir: 0, epik: 0, efsane: 0 };
      for (let i = 0; i < 100_000; i++) count[rollBasket(s, rng).rarity] += 1; // state değişmediği için pity 0 kalır
      for (const r of RARITIES) expect(Math.abs(count[r] / 100_000 - odds[r])).toBeLessThan(0.01);
    }
  });
  it('aynı nadirlikteki cinsler eşit olasılıkla çıkar', () => {
    const s = makeState();
    const rng = seeded(7);
    const c = {};
    for (let i = 0; i < 60_000; i++) { const r = rollBasket(s, rng); if (r.rarity === 'yaygin') c[r.breed] = (c[r.breed] || 0) + 1; }
    const vals = Object.values(c);
    expect(vals).toHaveLength(5);
    const mean = vals.reduce((a, b) => a + b, 0) / 5;
    for (const v of vals) expect(Math.abs(v - mean) / mean).toBeLessThan(0.05);
  });
});

describe('çekiliş', () => {
  it('state değişmez', () => {
    const s = makeState();
    const before = JSON.stringify(s);
    rollBasket(s, seeded(1));
    expect(JSON.stringify(s)).toBe(before);
  });
  it('sahip olunmayan cins: yeni, 0 yıldız, iade yok', () => {
    const s = makeState();
    const r = rollBasket(s, fixed(0.99)); // yaygın değil → nadir (siyam)
    expect(r).toMatchObject({ breed: 'siyam', rarity: 'nadir', isNew: true, stars: 0, refund: 0 });
  });
  it('tekrar çıkan cins +1 yıldız alır', () => {
    const s = makeState({ stars: { sarman: 2 } });
    const r = rollBasket(s, fixed(0)); // yaygın, ilk cins = sarman
    expect(r).toMatchObject({ breed: 'sarman', isNew: false, stars: 3, refund: 0 });
  });
  it('5 yıldızlı cins tekrar çıkarsa iade = sepet fiyatı, yıldız 5 kalır', () => {
    const s = makeState({ stars: { sarman: 5 }, items: { ...makeState().items, bowl: 10, box: 10 } });
    const r = rollBasket(s, fixed(0));
    expect(r).toMatchObject({ breed: 'sarman', stars: 5, isNew: false });
    expect(r.refund).toBe(basketPrice(s));
    expect(r.refund).toBeGreaterThan(0);
  });
  it('applyRoll: yeni cins eklenir, pity 0, sayaç artar', () => {
    const s = makeState({ basket: { paid: 0, free: 0, pity: 4 } });
    applyRoll(s, rollBasket(s, fixed(0.99)));
    expect(s.breeds).toContain('siyam');
    expect(s.stars.siyam).toBe(0);
    expect(s.basket.pity).toBe(0);
    expect(s.stats.baskets).toBe(1);
  });
  it('applyRoll: tekrar → yıldız artar, pity +1, iade mırlamaya eklenir', () => {
    const s = makeState({ stars: { sarman: 5 }, basket: { paid: 0, free: 0, pity: 2 }, purrs: 10 });
    const roll = rollBasket(s, fixed(0));
    applyRoll(s, roll);
    expect(s.basket.pity).toBe(3);
    expect(s.purrs).toBe(10 + roll.refund);
    const t = makeState({ stars: { sarman: 1 } });
    applyRoll(t, rollBasket(t, fixed(0)));
    expect(t.stars.sarman).toBe(2);
  });
});

describe('garanti (pity)', () => {
  it('pity 9 iken sahip olunmayan cins varsa hep yeni cins verir', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = makeState({ basket: { paid: 0, free: 0, pity: 9 }, breeds: ['sarman', 'siyah', 'tekir'] });
      expect(rollBasket(s, seeded(seed)).isNew).toBe(true);
    }
  });
  it('garantili çekiliş de nadirliği ağırlıkla seçer, yalnızca sahip olunmayanlar arasından', () => {
    // sokakta sahip olunmayan: kızıl, krem (yaygın), siyam (nadir)
    const s = makeState({ basket: { paid: 0, free: 0, pity: 9 }, breeds: ['sarman', 'siyah', 'tekir'] });
    const rng = seeded(99);
    const c = { kizil: 0, krem: 0, siyam: 0 };
    for (let i = 0; i < 20_000; i++) c[rollBasket(s, rng).breed] += 1;
    expect(Object.values(c).every((v) => v > 0)).toBe(true);
    expect(c.siyam / 20_000).toBeCloseTo(28 / 88, 1);
  });
  it('pity 9 değilken yeni cins garanti değil', () => {
    const s = makeState({ basket: { paid: 0, free: 0, pity: 8 }, breeds: ['sarman', 'siyah', 'tekir'] });
    expect(rollBasket(s, fixed(0)).isNew).toBe(false); // sarman tekrar
  });
  it('havuzdaki her cins sahipse garanti devreye girmez', () => {
    const all = basketPool(makeState());
    const s = makeState({ basket: { paid: 0, free: 0, pity: 9 }, breeds: all });
    const r = rollBasket(s, fixed(0));
    expect(r.isNew).toBe(false);
  });
  it('yeni cins çıkmayan her açılışta pity +1', () => {
    const s = makeState({ breeds: ['sarman', 'siyah', 'tekir', 'kizil', 'krem', 'siyam'] });
    for (let i = 1; i <= 3; i++) { applyRoll(s, rollBasket(s, seeded(i))); expect(s.basket.pity).toBe(i); }
  });
});

describe('fiyat', () => {
  it('sabitler (denge simülasyonuyla ayarlanmış)', () => {
    expect([PRICE_FLOOR, PRICE_SECONDS, PRICE_GROWTH]).toEqual([100, 20, 1.15]);
  });
  it('başlangıçta taban fiyat 100', () => {
    expect(basketPrice(makeState())).toBe(100);
  });
  it('max(taban, saniye × coşkusuz üretim/sn) × büyüme^n', () => {
    const s = makeState({ items: { ...makeState().items, box: 10 }, frenzyUntil: 9e12 }); // coşku sürerken bile coşkusuz
    const pps = productionPerSec(s, { frenzy: false });
    expect(basketPrice(s)).toBeCloseTo(Math.max(PRICE_FLOOR, PRICE_SECONDS * pps));
    s.basket.paid = 3;
    expect(basketPrice(s)).toBeCloseTo(Math.max(PRICE_FLOOR, PRICE_SECONDS * pps) * PRICE_GROWTH ** 3);
  });
  it('n yalnızca ücretli açılışla artar, bedava artırmaz', () => {
    const s = makeState({ purrs: 1e6 });
    grantFreeBaskets(s, 1);
    expect(openBasket(s, 'free', fixed(0))).not.toBeNull();
    expect(s.basket.paid).toBe(0);
    expect(openBasket(s, 'paid', fixed(0))).not.toBeNull();
    expect(s.basket.paid).toBe(1);
  });
});

describe('açma (ücretli / bedava)', () => {
  it('yetersiz mırlamada null ve state değişmez', () => {
    const s = makeState({ purrs: 99 });
    const before = JSON.stringify(s);
    expect(openBasket(s, 'paid', fixed(0))).toBeNull();
    expect(JSON.stringify(s)).toBe(before);
  });
  it('bedava sepet yokken null', () => {
    const s = makeState({ purrs: 1e6 });
    const before = JSON.stringify(s);
    expect(openBasket(s, 'free', fixed(0))).toBeNull();
    expect(JSON.stringify(s)).toBe(before);
  });
  it('ücretli açılış fiyatı düşer, mırlama eksiye inmez', () => {
    const s = makeState({ purrs: 100 });
    expect(openBasket(s, 'paid', fixed(0.99))).not.toBeNull();
    expect(s.purrs).toBe(0);
    expect(openBasket(s, 'paid', fixed(0.99))).toBeNull(); // çift dokunuş: ikinci açılış olmaz
    expect(s.purrs).toBe(0);
    expect(s.stats.baskets).toBe(1);
  });
  it('bedava açılış bedava sayısını düşürür', () => {
    const s = makeState();
    grantFreeBaskets(s, 2);
    openBasket(s, 'free', fixed(0.99));
    expect(s.basket.free).toBe(1);
    expect(s.purrs).toBe(0);
  });
  it('bilinmeyen tür null', () => {
    expect(openBasket(makeState({ purrs: 1e9 }), 'x', fixed(0))).toBeNull();
  });
  it('5★ iade ödenen tutar kadar: net maliyet 0, n yine artar', () => {
    const s = makeState({ purrs: 100, stars: { sarman: 5 } });
    const r = openBasket(s, 'paid', fixed(0));
    expect(r.refund).toBe(100);
    expect(s.purrs).toBe(100);
    expect(s.basket.paid).toBe(1);
  });
  it('havuzdaki tüm cinsler 5★ iken açılış yalnızca iade verir, NaN yok', () => {
    const all = basketPool(makeState());
    const stars = Object.fromEntries(all.map((b) => [b, 5]));
    const s = makeState({ breeds: all, stars, purrs: 1e15, basket: { paid: 0, free: 0, pity: 9 } });
    const rng = seeded(5);
    for (let i = 0; i < 100; i++) {
      const before = s.purrs;
      const r = openBasket(s, 'paid', rng);
      expect(r).not.toBeNull();
      expect(r.isNew).toBe(false);
      expect(r.stars).toBe(5);
      expect(r.refund).toBeGreaterThan(0);
      expect(Number.isFinite(s.purrs)).toBe(true);
      expect(Math.abs(s.purrs - before)).toBeLessThan(1); // ödenen iade edilir
    }
    expect(s.breeds).toEqual(all);
  });
});

describe('bedava sepet', () => {
  it('grantFreeBaskets sayıyı artırır', () => {
    const s = makeState();
    grantFreeBaskets(s, 3);
    expect(s.basket.free).toBe(3);
  });
  it('eski kayıtta basket alanı yoksa da çökmez', () => {
    const s = makeState();
    delete s.basket;
    grantFreeBaskets(s, 1);
    expect(s.basket).toEqual({ paid: 0, free: 1, pity: 0 });
  });
});

describe('yıldız ve ölçek', () => {
  it('toplam yıldız', () => {
    expect(totalStars(makeState({ stars: { a: 2, b: 3 } }))).toBe(5);
    expect(totalStars(makeState())).toBe(0);
  });
  it('breedScale = 0.7 + 0.06 × yıldız; 5★ tam boy', () => {
    const s = makeState({ stars: { siyah: 3, tekir: 5 } });
    expect(breedScale(s, 'sarman')).toBeCloseTo(0.7);
    expect(breedScale(s, 'siyah')).toBeCloseTo(0.88);
    expect(breedScale(s, 'tekir')).toBeCloseTo(1);
  });
  it('legacyAdult cinsleri 0★ iken de tam boy', () => {
    const s = makeState({ legacyAdult: ['siyah'], stars: {} });
    expect(breedScale(s, 'siyah')).toBe(1);
    expect(breedScale(s, 'sarman')).toBeCloseTo(0.7);
  });
});

describe('veri', () => {
  it('her cinsin nadirliği ve havuzu var, unlock kalktı', () => {
    for (const b of BREEDS) {
      expect(RARITIES).toContain(b.rarity);
      expect(['sokak', 'bahce', 'kafe', 'cati', 'otel']).toContain(b.pool);
      expect(b.unlock).toBeUndefined();
    }
    expect(ITEMS.length).toBeGreaterThan(0);
  });
});

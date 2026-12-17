import { describe, it, expect } from 'vitest';
import BREEDS from '../src/data/breeds.json';
import {
  breedBonus, breedProdMult, tapMult, passerbyMult, basketDiscount, pityAt, frenzyMs, goldenPerFree,
  offlineCapSec, frenzyMult, venueDiscount, goldenGapMult, pawRate,
} from '../src/core/perks.js';
import { globalMultiplier, tapValue, productionPerSec, isFrenzy } from '../src/core/economy.js';
import { offlineEarnings } from '../src/core/offline.js';
import { basketPrice, rollBasket } from '../src/core/basket.js';
import { venueCost } from '../src/core/progress.js';
import { passerbyBonus } from '../src/core/kittens.js';
import { makeState } from './helpers.js';

const close = (a, b) => expect(a).toBeCloseTo(b, 9);

describe('cins üretim bonusu', () => {
  it('yaygın 0★ +%3', () => close(breedProdMult(makeState({ breeds: ['sarman'] })), 1.03));
  it('efsane 5★ ×2 → +%70', () => close(breedProdMult(makeState({ breeds: ['altin'], stars: { altin: 5 } })), 1.7));
  it('bütün cinsler 0★ toplamı', () => close(breedProdMult(makeState({ breeds: BREEDS.map((b) => b.id) })), 1 + 6 * 0.03 + 5 * 0.06 + 4 * 0.15 + 2 * 0.35));
  it('stars eksikse 0★', () => close(breedBonus(makeState({ breeds: ['siyam'], stars: undefined }), 'siyam'), 0.06));
  it('sahip olunmayan cins 0, kilitli kart için 0★ değeri', () => {
    const s = makeState();
    expect(breedBonus(s, 'gece')).toBe(0);
    close(breedBonus(s, 'gece', { owned: false }), 0.15);
  });
  it('globalMultiplier cins çarpanını kullanır', () => {
    close(globalMultiplier(makeState({ breeds: ['sarman', 'siyam'] })), 1.09);
  });
});

describe('özellikler', () => {
  const base = makeState();
  const own = (id) => makeState({ breeds: ['sarman', id] });
  it('varsayılanlar', () => {
    expect([tapMult(base), passerbyMult(base), basketDiscount(base), pityAt(base), frenzyMs(base), goldenPerFree(base),
      offlineCapSec(base), frenzyMult(base), venueDiscount(base), goldenGapMult(base), pawRate(base)])
      .toEqual([1, 1, 0, 9, 30000, 5, 8 * 3600, 5, 0, 1, 0.3]);
  });
  it('siyam dokunuşu ikiye katlar', () => expect(tapValue(own('siyam'))).toBe(2 * tapValue(makeState({ breeds: ['sarman'] }))));
  it('sfenks yoldan geçeni ×3', () => {
    const s = own('sfenks'); s.items.bowl = 100;
    close(passerbyBonus(s), 3 * 60 * productionPerSec(s));
  });
  it('çikolata sepeti %15 ucuz', () => close(basketPrice(own('cikolata')), 85));
  it('rus mavisi garantiyi 7. sepete çeker', () => {
    const s = own('rusmavisi'); s.basket.pity = 6;
    expect(rollBasket(s, () => 0).isNew).toBe(true);
  });
  it('duman coşkuyu 45 sn yapar', () => expect(frenzyMs(own('duman'))).toBe(45000));
  it('lila: her 3. altın kedi', () => expect(goldenPerFree(own('lila'))).toBe(3));
  it('gece çevrimdışı sınırı 12 saat', () => {
    const s = own('gece'); s.items.bowl = 10;
    expect(offlineEarnings(s, 20 * 3600 * 1000).seconds).toBe(12 * 3600);
  });
  it('bulut coşkuyu ×7 yapar', () => {
    const s = own('bulut'); s.frenzyUntil = 1000;
    expect(isFrenzy(s)).toBe(true);
    close(globalMultiplier(s), 7 * globalMultiplier({ ...s, frenzyUntil: 0 }));
  });
  it('inci mekânları %20 ucuzlatır', () => close(venueCost('bahce', own('inci')), 0.8 * venueCost('bahce')));
  it('altın kedi 2 kat sık', () => expect(goldenGapMult(own('altin'))).toBe(0.5));
  it('kraliyet: pati bonusu ×1,5', () => {
    const s = makeState({ breeds: ['sarman', 'kraliyet'], paws: 16 });
    close(globalMultiplier(s), (1 + 0.45 * 4) * breedProdMult(s));
  });
});

import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import {
  itemCost, itemMultiplier, productionPerSec, tapValue, tapUpgradeCost,
  canBuyItem, buyItem, buyTapUpgrade, earn, globalMultiplier, FRENZY_MULT,
  bulkCost, maxAffordable, buyCount,
} from '../src/core/economy.js';
import { makeState } from './helpers.js';
import { availableUpgrades } from '../src/core/upgrades.js';

const bowl = ITEMS.find((i) => i.id === 'bowl');

describe('ekonomi', () => {
  it('fiyat taban × 1.15^adet', () => {
    expect(itemCost(bowl, 0)).toBe(15);
    expect(itemCost(bowl, 10)).toBeCloseTo(15 * 1.15 ** 10);
  });
  it('kilometre taşları 25/50/100 → ×2/×4/×8', () => {
    expect(itemMultiplier(24)).toBe(1);
    expect(itemMultiplier(25)).toBe(2);
    expect(itemMultiplier(50)).toBe(4);
    expect(itemMultiplier(100)).toBe(8);
  });
  it('saniyelik üretim kilometre taşlarını içerir', () => {
    const s = makeState({ items: { ...makeState().items, box: 3, bowl: 25 } });
    expect(productionPerSec(s)).toBeCloseTo((3 * 1 + 25 * 0.1 * 2) * 1.03); // tek cins (yaygın) +%3
  });
  it('dokunma değeri = 2^seviye + üretimin %5i', () => {
    expect(tapValue(makeState())).toBe(1);
    const s = makeState({ tapLevel: 2, items: { ...makeState().items, box: 100 } });
    // 100 kutu → 100 × 1 × 8 = 800/sn × 1.03 (tek cins) = 824 → 4 + 41.2
    expect(tapValue(s)).toBeCloseTo(4 + 0.05 * 824);
  });
  it('sevgi eli fiyatı 100 × 5^seviye', () => {
    expect(tapUpgradeCost(0)).toBe(100);
    expect(tapUpgradeCost(2)).toBe(2500);
  });
  it('art arda iki alımda para tam bir alımlıksa yalnızca bir alım olur', () => {
    const s = makeState({ purrs: 15 });
    expect(buyItem(s, 'bowl')).toBe(true);
    expect(buyItem(s, 'bowl')).toBe(false);
    expect(s.purrs).toBe(0);
    expect(s.items.bowl).toBe(1);
  });
  it('mekânı açılmamış eşya alınamaz', () => {
    const s = makeState({ purrs: 1e9 });
    expect(canBuyItem(s, 'cushion')).toBe(false);
    expect(buyItem(s, 'cushion')).toBe(false);
    s.venue = 'bahce';
    expect(buyItem(s, 'cushion')).toBe(true);
  });
  it('sevgi eli alınınca seviye artar ve para düşer', () => {
    const s = makeState({ purrs: 150 });
    expect(buyTapUpgrade(s)).toBe(true);
    expect(s.tapLevel).toBe(1);
    expect(s.purrs).toBe(50);
    expect(buyTapUpgrade(s)).toBe(false);
  });
  it('earn hem bakiyeyi hem toplamı artırır', () => {
    const s = makeState();
    earn(s, 12.5);
    expect(s.purrs).toBe(12.5);
    expect(s.totalEarned).toBe(12.5);
  });
  it('earn ömür boyu kazancı da artırır', () => {
    const s = makeState({ lifetimeEarned: 100 });
    earn(s, 12.5);
    expect(s.lifetimeEarned).toBe(112.5);
  });
  it('bir geliştirme kademesi eşyanın üretimini ×2 yapar', () => {
    const s = makeState({ items: { ...makeState().items, box: 5 }, breeds: [] });
    expect(productionPerSec(s)).toBeCloseTo(5);
    s.upgrades.box = 1;
    expect(productionPerSec(s)).toBeCloseTo(10);
    s.upgrades.box = 3;
    expect(productionPerSec(s)).toBeCloseTo(40);
  });
  it('pati, başarım ve cins çarpanları elle hesaplanmış örnekle uygulanır', () => {
    // 10 kutu = 10/sn; 4 pati ×(1 + 0.3·√4) = ×1.6; 5 başarım ×1.1; 4 yaygın cins ×1.12; 2 büyümüş kedi ×1.04
    const s = makeState({
      items: { ...makeState().items, box: 10 }, paws: 4, grownCats: 2,
      achievements: ['a', 'b', 'c', 'd', 'e'], breeds: ['sarman', 'siyah', 'tekir', 'kizil'],
    });
    expect(productionPerSec(s)).toBeCloseTo(10 * 1.6 * 1.1 * 1.12 * 1.04);
    expect(globalMultiplier(s)).toBeCloseTo(1.6 * 1.1 * 1.12 * 1.04);
  });
  it('yıldız cinsin bonusunu ★ başına %20 büyütür', () => {
    const s = makeState({ items: { ...makeState().items, box: 10 }, breeds: ['sarman'], stars: { sarman: 5 } });
    expect(productionPerSec(s)).toBeCloseTo(10 * (1 + 0.03 * 2));
  });
  it('coşku üretimi ×5 yapar, frenzy:false yok sayar', () => {
    const s = makeState({ items: { ...makeState().items, box: 10 }, breeds: [], lastSeen: 1000, frenzyUntil: 5000 });
    expect(FRENZY_MULT).toBe(5);
    expect(productionPerSec(s)).toBeCloseTo(50);
    expect(productionPerSec(s, { frenzy: false })).toBeCloseTo(10);
    s.lastSeen = 5000; // süre doldu
    expect(productionPerSec(s)).toBeCloseTo(10);
  });
  it('dokunuş altın pati çarpanını uygular; coşku dokunuşa girmez', () => {
    const s = makeState({ tapLevel: 2, paws: 25, breeds: [], frenzyUntil: 9e12 });
    expect(tapValue(s)).toBeCloseTo(4 * (1 + 0.3 * 5));
  });
  it('geçmiş mekânın eşyası alınamaz, yeni mekânın sürümü alınır', () => {
    const s = makeState({ venue: 'bahce', purrs: 1e6 });
    expect(buyItem(s, 'bowl')).toBe(false);
    expect(s.purrs).toBe(1e6);
    expect(canBuyItem(s, 'bowl_bahce')).toBe(true);
    expect(buyItem(s, 'bowl_bahce')).toBe(true);
  });
  it('geçmiş mekânın eşyası geliştirilemez', () => {
    const s = makeState({ venue: 'bahce', purrs: 1e9, items: { ...makeState().items, bowl: 10, bowl_bahce: 10 } });
    expect(availableUpgrades(s).map((u) => u.itemId)).toEqual(['bowl_bahce']);
  });
});


describe('toplu alım', () => {
  const item = { baseCost: 100 };
  it('bulkCost tek tek alımların toplamına eşit', () => {
    let sum = 0;
    for (let k = 0; k < 10; k++) sum += 100 * 1.15 ** (3 + k);
    expect(bulkCost(item, 3, 10)).toBeCloseTo(sum, 6);
    expect(bulkCost(item, 3, 0)).toBe(0);
  });
  it('maxAffordable sınırda doğru sayar', () => {
    const exact = bulkCost(item, 0, 7);
    expect(maxAffordable(item, 0, exact)).toBe(7);
    expect(maxAffordable(item, 0, exact - 0.01)).toBe(6);
    expect(maxAffordable(item, 0, 99)).toBe(0);
  });
  it('buyCount: max en az 1, sayı kipi olduğu gibi', () => {
    expect(buyCount(item, 0, 0, 'max')).toBe(1);
    expect(buyCount(item, 0, 1e9, 10)).toBe(10);
  });
});

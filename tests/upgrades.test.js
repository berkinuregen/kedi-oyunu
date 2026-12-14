import { describe, it, expect } from 'vitest';
import { ITEM_BY_ID } from '../src/data/items.js';
import { UPGRADE_TIERS, upgradeCost, availableUpgrades, buyUpgrade } from '../src/core/upgrades.js';
import { productionPerSec } from '../src/core/economy.js';
import { makeState } from './helpers.js';

describe('geliştirmeler', () => {
  it('kademeler 10/25/50/100 adette, ×20/200/5000/1e5 fiyatla', () => {
    expect(UPGRADE_TIERS).toEqual([
      { at: 10, mult: 20 }, { at: 25, mult: 200 }, { at: 50, mult: 5000 }, { at: 100, mult: 1e5 },
    ]);
    expect(upgradeCost(ITEM_BY_ID.bowl, 1)).toBeCloseTo(15 * 20);
    expect(upgradeCost(ITEM_BY_ID.bowl, 4)).toBeCloseTo(15 * 1e5);
  });
  it('adet eşiğine ulaşmayan eşyada geliştirme çıkmaz', () => {
    const s = makeState();
    s.items.bowl = 9;
    expect(availableUpgrades(s)).toEqual([]);
    s.items.bowl = 10;
    expect(availableUpgrades(s)).toEqual([{ itemId: 'bowl', tier: 1, cost: 300 }]);
  });
  it('kilitli mekânın eşyası döndürülmez', () => {
    const s = makeState();
    s.items.cushion = 50; // bahçe eşyası ama oyuncu sokakta
    expect(availableUpgrades(s)).toEqual([]);
    s.venue = 'bahce';
    expect(availableUpgrades(s).map((u) => u.itemId)).toEqual(['cushion']);
    expect(availableUpgrades(s)[0].tier).toBe(1);
  });
  it('ucuzdan pahalıya sıralanır; her eşyadan yalnızca sıradaki kademe', () => {
    const s = makeState({ venue: 'bahce' });
    s.items.bowl_bahce = 30; s.items.box_bahce = 10; s.items.cushion = 10; s.items.bowl = 30; // bowl: geçmiş mekân, listelenmez
    const list = availableUpgrades(s);
    expect(list.map((u) => u.itemId)).toEqual(['bowl_bahce', 'box_bahce', 'cushion']);
    expect(list[0].tier).toBe(1);
    expect(list.map((u) => u.cost)).toEqual([...list.map((u) => u.cost)].sort((a, b) => a - b));
  });
  it('alınca ×2 olur, para düşer, sıradaki kademe açılır; yetersiz parayla alınmaz', () => {
    const s = makeState({ purrs: 100 });
    s.items.bowl = 30;
    expect(buyUpgrade(s, 'bowl')).toBe(false);
    const before = productionPerSec(s);
    s.purrs = 1e6;
    expect(buyUpgrade(s, 'bowl')).toBe(true);
    expect(s.upgrades.bowl).toBe(1);
    expect(s.purrs).toBeCloseTo(1e6 - 300);
    expect(productionPerSec(s)).toBeCloseTo(before * 2);
    expect(availableUpgrades(s)[0]).toMatchObject({ itemId: 'bowl', tier: 2 });
  });
  it('4. kademeden sonra boş döner ve alım reddedilir', () => {
    const s = makeState({ purrs: 1e30, venue: 'otel' });
    s.items.bowl = 100; s.upgrades.bowl = 4;
    expect(availableUpgrades(s)).toEqual([]);
    expect(buyUpgrade(s, 'bowl')).toBe(false);
    expect(s.upgrades.bowl).toBe(4);
  });
  it('bilinmeyen eşya ya da eşiği geçilmemiş kademe alınmaz', () => {
    const s = makeState({ purrs: 1e30 });
    expect(buyUpgrade(s, 'yok')).toBe(false);
    s.items.bowl = 9;
    expect(buyUpgrade(s, 'bowl')).toBe(false);
  });
});

describe('eşya görseli yolu', () => {
  it('kademe 0 eski yol, diğerleri -t{n}; aralık dışı sıkıştırılır', async () => {
    const { itemArt } = await import('../src/data/items.js');
    expect(itemArt('bowl', 0)).toBe('items/bowl.png');
    expect(itemArt('bowl', 3)).toBe('items/bowl-t3.png');
    expect(itemArt('bowl', 9)).toBe('items/bowl-t4.png');
    expect(itemArt('bowl', -2)).toBe('items/bowl.png');
    expect(itemArt('bowl')).toBe('items/bowl.png');
  });
});

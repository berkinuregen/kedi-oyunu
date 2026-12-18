import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';
import { spentOn } from '../src/core/renew.js';

const NOW = 1_800_000_000_000;

describe('oyun durumu ve kayıt', () => {
  it('yeni oyun varsayılan değerlerle başlar', () => {
    const s = createState(NOW);
    expect(s).toMatchObject({ version: 3, purrs: 0, totalEarned: 0, tapLevel: 0, venue: 'sokak', breeds: ['sarman'], kittens: [], grownCats: 0, lastSeen: NOW, settings: { sound: true, music: true, lang: null, notify: null } });
    expect(Object.values(s.items).every((n) => n === 0)).toBe(true);
    expect(Object.keys(s.items)).toHaveLength(45);
    expect(s).toMatchObject({
      lifetimeEarned: 0, paws: 0, upgrades: {}, achievements: [],
      stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0 },
      daily: { lastDay: null, streak: 0 }, frenzyUntil: 0,
    });
  });
  it('yeni oyun sepet alanlarıyla başlar', () => {
    const s = createState(NOW);
    expect(s).toMatchObject({ stars: {}, basket: { paid: 0, free: 0, pity: 0 }, legacyAdult: [], breeds: ['sarman'] });
    expect(s.stats.baskets).toBe(0);
  });
  it('kaydet → yükle aynı durumu verir', () => {
    const s = createState(NOW);
    s.purrs = 123.4; s.items.box = 7; s.venue = 'bahce'; s.breeds.push('siyah');
    s.kittens.push({ breed: 'siyah', born: NOW - 1000 }); s.grownCats = 4;
    const { state, corrupt } = deserialize(serialize(s), NOW + 5);
    expect(corrupt).toBe(false);
    expect(state).toEqual(s);
  });
  it('kayıt yoksa yeni oyun, bozuk sayılmaz', () => {
    const r = deserialize(null, NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state).toEqual(createState(NOW));
  });
  it('bonusPaws olmayan v2 kaydı 0 ile yüklenir, olan korunur', () => {
    const { bonusPaws, ...eski } = createState(NOW);
    const r = deserialize(JSON.stringify(eski), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state.bonusPaws).toBe(0);
    const s = createState(NOW); s.bonusPaws = 2; s.paws = 2;
    expect(deserialize(serialize(s), NOW).state.bonusPaws).toBe(2);
  });
  it.each([
    ['bozuk JSON', '{bozuk'],
    ['boş metin', ''],
    ['bilinmeyen sürüm', '{"version":99}'],
    ['sayı yerine metin', JSON.stringify({ ...createState(NOW), purrs: 'abc' })],
    ['negatif sayı', JSON.stringify({ ...createState(NOW), totalEarned: -5 })],
    ['bilinmeyen mekân', JSON.stringify({ ...createState(NOW), venue: 'ay' })],
    ['sonsuz bonus pati', '{"version":2,"bonusPaws":1e999}'],
    ['negatif bonus pati', JSON.stringify({ ...createState(NOW), bonusPaws: -1 })],
    ['negatif pati', JSON.stringify({ ...createState(NOW), paws: -1 })],
    ['sonsuz ömür kazancı', '{"version":2,"lifetimeEarned":1e999}'],
    ['geçersiz geliştirme kademesi', JSON.stringify({ ...createState(NOW), upgrades: { bowl: 9 } })],
    ['başarım dizi değil', JSON.stringify({ ...createState(NOW), achievements: 'x' })],
    ['bozuk yavru', JSON.stringify({ ...createState(NOW), kittens: [{ breed: 5, born: 'x' }] })],
  ])('%s → yeni oyun, bozuk işaretli', (_, text) => {
    const r = deserialize(text, NOW);
    expect(r.corrupt).toBe(true);
    expect(r.state).toEqual(createState(NOW));
  });
  it('eksik alanlar varsayılanla doldurulur', () => {
    const old = createState(NOW); old.purrs = 50; delete old.settings; delete old.items.counter;
    const r = deserialize(JSON.stringify(old), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state.purrs).toBe(50);
    expect(r.state.settings).toEqual({ sound: true, music: true, lang: null, notify: null });
    expect(r.state.items.counter).toBe(0);
  });
  it('v1 kayıt (sokakta) kayıpsız v3 olur', () => {
    const v1 = {
      version: 1, purrs: 70, totalEarned: 5000, items: { bowl: 12, box: 3 }, tapLevel: 2, venue: 'sokak',
      breeds: ['sarman', 'siyah'], kittens: [{ breed: 'siyah', born: 99 }], grownCats: 3, lastSeen: 42,
      settings: { sound: false, lang: 'en' },
    };
    const r = deserialize(JSON.stringify(v1), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state).toMatchObject({
      version: 3, purrs: 70, totalEarned: 5000, lifetimeEarned: 5000, paws: 0, tapLevel: 2, venue: 'sokak',
      breeds: ['sarman', 'siyah'], kittens: [{ breed: 'siyah', born: 99 }], grownCats: 3, lastSeen: 42,
      settings: { sound: false, music: true, lang: 'en', notify: null }, upgrades: {}, achievements: [], frenzyUntil: 0,
    });
    expect(r.state.items.bowl).toBe(12);
    expect(r.state.items.box).toBe(3);
    expect(r.state.daily).toEqual({ lastDay: null, streak: 0 });
  });
  it('v2 kayıt kafede: sokak+bahçe eşyaları geri ödenir, kafe eşyaları kalır', () => {
    const raw = { version: 2, venue: 'kafe', purrs: 10, totalEarned: 3e8, items: { bowl: 4, cushion: 2, counter: 3 }, upgrades: { cushion: 1 }, basket: { paid: 0, free: 0, pity: 0 } };
    const r = deserialize(JSON.stringify(raw), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.renewed).toBeCloseTo(spentOn('bowl', 4, 0) + spentOn('cushion', 2, 1));
    expect(r.state.purrs).toBeCloseTo(10 + r.renewed);
    expect([r.state.items.bowl, r.state.items.cushion, r.state.items.counter]).toEqual([0, 0, 3]);
    expect(r.state.upgrades).toEqual({});
    expect(r.state.totalEarned).toBe(3e8);
    expect(r.state.version).toBe(3);
  });
  it('göç bir kez olur: kaydedip yeniden yükleyince geri ödeme yok', () => {
    const first = deserialize(JSON.stringify({ version: 2, venue: 'bahce', totalEarned: 6e4, items: { bowl: 4 }, basket: { paid: 0, free: 0, pity: 0 } }), NOW);
    expect(first.renewed).toBeGreaterThan(0);
    const again = deserialize(serialize(first.state), NOW);
    expect(again.renewed).toBe(0);
    expect(again.state.purrs).toBeCloseTo(first.state.purrs);
  });
  it('v2 kayıt sokakta: göç yok', () => {
    const r = deserialize(JSON.stringify({ version: 2, venue: 'sokak', items: { bowl: 4 }, basket: { paid: 0, free: 0, pity: 0 } }), NOW);
    expect(r.renewed).toBe(0);
    expect(r.state.items.bowl).toBe(4);
  });
  it('v3 kayıtta yeni eşya kimlikleri okunur, geçmiş eşya dokunulmaz', () => {
    const r = deserialize(JSON.stringify({ version: 3, venue: 'bahce', items: { bowl_bahce: 7 }, upgrades: { bowl_bahce: 1 }, basket: { paid: 0, free: 0, pity: 0 } }), NOW);
    expect(r.renewed).toBe(0);
    expect(r.state.items.bowl_bahce).toBe(7);
    expect(r.state.upgrades.bowl_bahce).toBe(1);
  });
  it('v2 alanları kaydet → yükle korunur', () => {
    const s = createState(NOW);
    s.lifetimeEarned = 9e30; s.paws = 4; s.upgrades = { bowl: 3 }; s.achievements = ['taps100'];
    s.stats.taps = 10; s.daily = { lastDay: '2026-12-14', streak: 3 }; s.frenzyUntil = NOW + 5;
    expect(deserialize(serialize(s), NOW).state).toEqual(s);
  });
  it('eski kayıt (basket alanı yok): açık cinsler legacyAdult olur, bir kerelik 3 bedava sepet verilir', () => {
    const old = { ...createState(NOW), breeds: ['sarman', 'siyah', 'tekir'] };
    delete old.basket; delete old.stars; delete old.legacyAdult; delete old.stats.baskets;
    const r = deserialize(JSON.stringify(old), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state.legacyAdult).toEqual(['sarman', 'siyah', 'tekir']);
    expect(r.state.basket).toEqual({ paid: 0, free: 3, pity: 0 });
    expect(r.state.stars).toEqual({});
    expect(r.state.stats.baskets).toBe(0);
  });
  it('bedava sepet hediyesi yeniden yüklemede tekrar verilmez', () => {
    const old = { ...createState(NOW), breeds: ['sarman', 'siyah'] };
    delete old.basket; delete old.legacyAdult;
    const first = deserialize(JSON.stringify(old), NOW).state;
    const second = deserialize(serialize(first), NOW).state;
    expect(second.basket.free).toBe(3);
    expect(second.legacyAdult).toEqual(['sarman', 'siyah']);
    first.basket.free = 0; // harcandı
    expect(deserialize(serialize(first), NOW).state.basket.free).toBe(0);
  });
  it('hoş geldin bayrağı: eski kayıt ilk yüklemede true, kaydedilip yeniden yüklenince false', () => {
    const old = { ...createState(NOW), breeds: ['sarman', 'siyah'] };
    delete old.basket; delete old.legacyAdult;
    const first = deserialize(JSON.stringify(old), NOW);
    expect(first.welcome).toBe(true);
    expect(deserialize(serialize(first.state), NOW).welcome).toBe(false);
    expect(deserialize(null, NOW).welcome).toBe(false); // yeni oyuncu hediye görmez
    expect(deserialize('{bozuk', NOW).welcome).toBe(false);
  });
  it('v1 kayıt da eski sayılır (legacyAdult + 3 bedava)', () => {
    const v1 = { version: 1, purrs: 1, totalEarned: 1, items: {}, tapLevel: 0, venue: 'sokak', breeds: ['sarman', 'siyah'], kittens: [], grownCats: 0, lastSeen: 1 };
    const r = deserialize(JSON.stringify(v1), NOW).state;
    expect(r.legacyAdult).toEqual(['sarman', 'siyah']);
    expect(r.basket.free).toBe(3);
  });
  it('sepet alanları kaydet → yükle korunur', () => {
    const s = createState(NOW);
    s.breeds.push('siyam'); s.stars = { sarman: 2, siyam: 0 }; s.basket = { paid: 4, free: 2, pity: 7 };
    s.legacyAdult = ['sarman']; s.stats.baskets = 11;
    expect(deserialize(serialize(s), NOW).state).toEqual(s);
  });
  it.each([
    ['yıldız 6', { stars: { sarman: 6 } }],
    ['yıldız kesirli', { stars: { sarman: 1.5 } }],
    ['yıldız nesne değil', { stars: [1] }],
    ['basket sayı değil', { basket: { paid: 'x', free: 0, pity: 0 } }],
    ['basket eksi', { basket: { paid: 0, free: -1, pity: 0 } }],
    ['basket eksik alan', { basket: { paid: 0, free: 0 } }],
    ['legacyAdult dizi değil', { legacyAdult: 'sarman' }],
    ['legacyAdult sayı içerir', { legacyAdult: [1] }],
    ['stats.baskets geçersiz', { stats: { ...createState(NOW).stats, baskets: -3 } }],
  ])('bozuk sepet alanı reddedilir: %s', (_n, patch) => {
    const r = deserialize(JSON.stringify({ ...createState(NOW), ...patch }), NOW);
    expect(r.corrupt).toBe(true);
  });
  it('bilinmeyen eşya geliştirmesi sessizce atılır', () => {
    const s = { ...createState(NOW), upgrades: { bowl: 2, hayalet: 3 } };
    const r = deserialize(JSON.stringify(s), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state.upgrades).toEqual({ bowl: 2 });
  });
});

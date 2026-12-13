import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';

const NOW = 1_800_000_000_000;

describe('oyun durumu ve kayıt', () => {
  it('yeni oyun varsayılan değerlerle başlar', () => {
    const s = createState(NOW);
    expect(s).toMatchObject({ version: 2, purrs: 0, totalEarned: 0, tapLevel: 0, venue: 'sokak', breeds: ['sarman'], kittens: [], grownCats: 0, lastSeen: NOW, settings: { sound: true, lang: null } });
    expect(Object.values(s.items).every((n) => n === 0)).toBe(true);
    expect(Object.keys(s.items)).toHaveLength(15);
    expect(s).toMatchObject({
      lifetimeEarned: 0, paws: 0, upgrades: {}, achievements: [],
      stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0 },
      daily: { lastDay: null, streak: 0 }, frenzyUntil: 0,
    });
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
    expect(r.state.settings).toEqual({ sound: true, lang: null });
    expect(r.state.items.counter).toBe(0);
  });
  it('v1 kayıt kayıpsız v2 olur', () => {
    const v1 = {
      version: 1, purrs: 70, totalEarned: 5000, items: { bowl: 12, box: 3 }, tapLevel: 2, venue: 'bahce',
      breeds: ['sarman', 'siyah'], kittens: [{ breed: 'siyah', born: 99 }], grownCats: 3, lastSeen: 42,
      settings: { sound: false, lang: 'en' },
    };
    const r = deserialize(JSON.stringify(v1), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state).toMatchObject({
      version: 2, purrs: 70, totalEarned: 5000, lifetimeEarned: 5000, paws: 0, tapLevel: 2, venue: 'bahce',
      breeds: ['sarman', 'siyah'], kittens: [{ breed: 'siyah', born: 99 }], grownCats: 3, lastSeen: 42,
      settings: { sound: false, lang: 'en' }, upgrades: {}, achievements: [], frenzyUntil: 0,
    });
    expect(r.state.items.bowl).toBe(12);
    expect(r.state.items.box).toBe(3);
    expect(r.state.daily).toEqual({ lastDay: null, streak: 0 });
  });
  it('v2 alanları kaydet → yükle korunur', () => {
    const s = createState(NOW);
    s.lifetimeEarned = 9e30; s.paws = 4; s.upgrades = { bowl: 3 }; s.achievements = ['taps100'];
    s.stats.taps = 10; s.daily = { lastDay: '2026-12-14', streak: 3 }; s.frenzyUntil = NOW + 5;
    expect(deserialize(serialize(s), NOW).state).toEqual(s);
  });
  it('bilinmeyen eşya geliştirmesi sessizce atılır', () => {
    const s = { ...createState(NOW), upgrades: { bowl: 2, hayalet: 3 } };
    const r = deserialize(JSON.stringify(s), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state.upgrades).toEqual({ bowl: 2 });
  });
});

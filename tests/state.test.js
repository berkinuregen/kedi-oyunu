import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';

const NOW = 1_800_000_000_000;

describe('oyun durumu ve kayıt', () => {
  it('yeni oyun varsayılan değerlerle başlar', () => {
    const s = createState(NOW);
    expect(s).toMatchObject({ version: 1, purrs: 0, totalEarned: 0, tapLevel: 0, venue: 'sokak', breeds: ['sarman'], kittens: [], grownCats: 0, lastSeen: NOW, settings: { sound: true, lang: null } });
    expect(Object.values(s.items).every((n) => n === 0)).toBe(true);
    expect(Object.keys(s.items)).toHaveLength(8);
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
  it.each([
    ['bozuk JSON', '{bozuk'],
    ['boş metin', ''],
    ['bilinmeyen sürüm', '{"version":99}'],
    ['sayı yerine metin', JSON.stringify({ ...createState(NOW), purrs: 'abc' })],
    ['negatif sayı', JSON.stringify({ ...createState(NOW), totalEarned: -5 })],
    ['bilinmeyen mekân', JSON.stringify({ ...createState(NOW), venue: 'ay' })],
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
});

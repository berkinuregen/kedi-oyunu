import { describe, it, expect } from 'vitest';
import VENUE_LAYOUT from '../src/data/venues.json';
import { floorClamp, itemSlots, placeItem, resetPlacements } from '../src/core/placements.js';
import { adopt } from '../src/core/prestige.js';
import { createState, serialize, deserialize } from '../src/core/state.js';
import { makeState } from './helpers.js';

const zone = VENUE_LAYOUT.sokak.zone;
const floor = VENUE_LAYOUT.sokak.floor; // duvarın bittiği satır → yolun başladığı satır

describe('eşya yerleşimi', () => {
  it('kayıt yoksa varsayılan yerleşim', () => {
    expect(itemSlots(makeState(), 'sokak')).toEqual(VENUE_LAYOUT.sokak.itemSlots);
  });
  it('kaydedilen konum varsayılanı ezer, diğerleri aynı kalır', () => {
    const s = makeState();
    expect(placeItem(s, 'sokak', 'bowl', { x: 40, y: zone.minY }, 12)).toEqual({ x: 40, y: zone.minY });
    expect(itemSlots(s, 'sokak').bowl).toEqual({ x: 40, y: zone.minY });
    expect(itemSlots(s, 'sokak').box).toEqual(VENUE_LAYOUT.sokak.itemSlots.box);
  });
  it('gökyüzü ve sahne dışı zemine sıkıştırılır, tam sayı olur', () => {
    expect(floor).toEqual({ minY: 173, maxY: 246 });
    expect(floorClamp('sokak', 12, { x: -50, y: 0 })).toEqual({ x: 6, y: 173 }); // duvara konamaz
    expect(floorClamp('sokak', 34, { x: 500, y: 999 })).toEqual({ x: 112 - 17, y: 246 }); // yola taşamaz
    expect(floorClamp('sokak', 12, { x: 50, y: 240 })).toEqual({ x: 50, y: 240 }); // yol başlangıcına kadar serbest
    expect(floorClamp('bahce', 12, { x: 50, y: 240 }).y).toBe(230); // bahçede çiçek tarhı sınır
    expect(floorClamp('sokak', 11, { x: 50.6, y: zone.minY + 2.4 })).toEqual({ x: 51, y: zone.minY + 2 });
  });
  it('mekânlar ayrı; sıfırlama yalnız o mekânı siler', () => {
    const s = makeState();
    placeItem(s, 'sokak', 'bowl', { x: 40, y: zone.minY }, 12);
    placeItem(s, 'bahce', 'cushion', { x: 40, y: VENUE_LAYOUT.bahce.zone.minY }, 28);
    resetPlacements(s, 'sokak');
    expect(itemSlots(s, 'sokak')).toEqual(VENUE_LAYOUT.sokak.itemSlots);
    expect(itemSlots(s, 'bahce').cushion).toEqual({ x: 40, y: VENUE_LAYOUT.bahce.zone.minY });
  });
  it('sahiplendirme düzeni silmez', () => {
    const s = makeState({ lifetimeEarned: 8e9 });
    placeItem(s, 'sokak', 'bowl', { x: 40, y: zone.minY }, 12);
    expect(adopt(s, 0)).toBeGreaterThan(0);
    expect(itemSlots(s, 'sokak').bowl).toEqual({ x: 40, y: zone.minY });
  });
  it('yeni oyun boş yerleşimle başlar; kaydet → yükle korunur', () => {
    const s = createState(0);
    expect(s.placements).toEqual({});
    placeItem(s, 'sokak', 'bowl', { x: 40, y: zone.minY }, 12);
    expect(deserialize(serialize(s), 0).state.placements).toEqual({ sokak: { bowl: { x: 40, y: zone.minY } } });
  });
  it('bozuk yerleşim kaydı oyunu bozmaz, bozuk girişler atılır', () => {
    const raw = { version: 3, basket: { paid: 0, free: 0, pity: 0 }, placements: {
      sokak: { bowl: { x: 40, y: zone.minY }, box: { x: 'a', y: 1 }, yok: { x: 1, y: 1 }, yarn: null },
      uzay: { bowl: { x: 1, y: 1 } }, bahce: 'x',
    } };
    const r = deserialize(JSON.stringify(raw), 0);
    expect(r.corrupt).toBe(false);
    expect(r.state.placements).toEqual({ sokak: { bowl: { x: 40, y: zone.minY } } });
    expect(deserialize(JSON.stringify({ ...raw, placements: 5 }), 0).state.placements).toEqual({});
  });
  it('prototip adlı anahtarlar atılır, sahne dışı konum sahneye çekilir', () => {
    const raw = { version: 3, basket: { paid: 0, free: 0, pity: 0 }, placements: {
      sokak: { constructor: { x: 1, y: 1 }, toString: { x: 1, y: 1 }, bowl: { x: 99999, y: -5 } }, __proto__x: {},
    } };
    const p = deserialize(JSON.stringify(raw), 0).state.placements;
    expect(Object.keys(p.sokak)).toEqual(['bowl']);
    expect(p.sokak.bowl).toEqual({ x: 112, y: 173 });
    const s = makeState();
    expect(placeItem(s, 'sokak', 'constructor', { x: 1, y: 1 }, 1)).toBeNull();
  });
});


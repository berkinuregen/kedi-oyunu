import { describe, it, expect } from 'vitest';
import BREEDS from '../src/data/breeds.json';
import { visibleCats, coverScale, randomPoint, stepToward, jumpPoint, sceneOffset, SCENE_W, SCENE_H } from '../src/scene/layout.js';
import { makeState } from './helpers.js';

describe('sahne yerleşimi', () => {
  it('en fazla 6 kedi, en son açılanlar öncelikli', () => {
    const v = visibleCats(makeState({ breeds: BREEDS.map((b) => b.id) }));
    expect(v).toHaveLength(6);
    expect(v).toContain('altin');
    expect(v).not.toContain('sarman');
  });
  it('tek kedi varsa yalnızca o', () => {
    expect(visibleCats(makeState())).toEqual(['sarman']);
  });
  it('sahne dikey ve tam ekranı kaplar (cover)', () => {
    expect(SCENE_W).toBe(112);
    expect(SCENE_H).toBe(320);
    // iPhone 390×844: genişlik belirler
    expect(coverScale(390, 844)).toBeCloseTo(390 / 112);
    // küçük Android 360×640: genişlik belirler
    expect(coverScale(360, 640)).toBeCloseTo(360 / 112);
    // her iki kenar da dolar
    for (const [w, h] of [[390, 844], [360, 640], [1024, 768]]) {
      const s = coverScale(w, h);
      expect(SCENE_W * s).toBeGreaterThanOrEqual(w - 0.001);
      expect(SCENE_H * s).toBeGreaterThanOrEqual(h - 0.001);
    }
  });
});

describe('kedilerin dolaşması', () => {
  const zone = { minX: 8, maxX: 104, minY: 94, maxY: 114 };
  it('rastgele hedef her zaman yürüme alanının içinde', () => {
    for (let i = 0; i < 200; i++) {
      const p = randomPoint(zone);
      expect(p.x).toBeGreaterThanOrEqual(zone.minX);
      expect(p.x).toBeLessThanOrEqual(zone.maxX);
      expect(p.y).toBeGreaterThanOrEqual(zone.minY);
      expect(p.y).toBeLessThanOrEqual(zone.maxY);
    }
  });
  it('hedefe doğru hızla ilerler, geçmez, varınca true döner', () => {
    const cat = { x: 10, y: 100 };
    expect(stepToward(cat, { x: 30, y: 100 }, 12, 1)).toBe(false);
    expect(cat.x).toBeCloseTo(22);
    expect(cat.dir).toBe(1);
    expect(stepToward(cat, { x: 30, y: 100 }, 12, 1)).toBe(true);
    expect(cat.x).toBe(30);
    stepToward(cat, { x: 0, y: 100 }, 12, 0.5);
    expect(cat.dir).toBe(-1);
  });
});

describe('duvardan atlama', () => {
  const from = { x: 40, y: 66 };
  const to = { x: 50, y: 105 };
  it('başlangıçta duvarda, sonda zeminde', () => {
    expect(jumpPoint(from, to, 0)).toEqual(from);
    expect(jumpPoint(from, to, 1)).toEqual(to);
  });
  it('önce yukarı sıçrar (yay çizer)', () => {
    expect(jumpPoint(from, to, 0.15).y).toBeLessThan(from.y);
  });
  it('t sınırların dışındaysa uca kırpılır', () => {
    expect(jumpPoint(from, to, 2)).toEqual(to);
  });
});

describe('sahneyi kedilerin alanına ortalama', () => {
  const base = { scale: 3.5, focusY: 186, sceneH: 320, screenH: 844 };
  it('kedilerin alanı görünür bölgenin ortasına gelir', () => {
    const off = sceneOffset({ ...base, top: 90, bottom: 790 });
    expect(186 * 3.5 - off).toBeCloseTo((90 + 790) / 2);
  });
  it('panel açılınca sahne yukarı kayar', () => {
    const open = sceneOffset({ ...base, top: 90, bottom: 430 });
    const closed = sceneOffset({ ...base, top: 90, bottom: 790 });
    expect(open).toBeGreaterThan(closed);
  });
  it('sahnenin üstünde ya da altında boşluk kalmaz', () => {
    expect(sceneOffset({ ...base, focusY: 5, top: 90, bottom: 790 })).toBe(0);
    expect(sceneOffset({ ...base, focusY: 319, top: 0, bottom: 100 })).toBeCloseTo(320 * 3.5 - 844);
  });
});

import VENUE_LAYOUT from '../src/data/venues.json';
import { describe, it, expect } from 'vitest';
import BREEDS from '../src/data/breeds.json';
import { visibleCats, coverScale, randomPoint, stepToward, jumpPoint, sceneOffset, perchPoints, followSpeed, itemAt, interactionFor, seatRow, walkZone, SCENE_W, SCENE_H } from '../src/scene/layout.js';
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
  it('yavru (lift 0.5) yarı yükseklikte sıçrar', () => {
    const tam = from.y - jumpPoint(from, to, 0.15).y;
    const yavru = from.y - jumpPoint(from, to, 0.15, 0.5).y;
    expect(yavru).toBeLessThan(tam);
    expect(jumpPoint(from, to, 1, 0.5)).toEqual(to);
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

describe('yol ve tünekler', () => {
  const small = { scale: 3.21, focusY: 180, top: 100, sceneH: 320, screenH: 640 };
  it('panel kapalıyken yol (showY) görünür bölgeye sığar', () => {
    const off = sceneOffset({ ...small, bottom: 560, showY: 270, keepY: 150 });
    expect(270 * 3.21 - off).toBeLessThanOrEqual(560);
    expect(150 * 3.21 - off).toBeGreaterThanOrEqual(100);
  });
  it('yol sığmıyorsa kedilerin alanı (keepY) öncelikli', () => {
    const off = sceneOffset({ ...small, bottom: 330, showY: 270, keepY: 150 });
    expect(150 * 3.21 - off).toBeGreaterThanOrEqual(100);
  });
  it('tünek noktaları: yalnızca sahip olunan eşyalar, eşyanın üst yüzeyinde', () => {
    const layout = { itemSlots: { scratcher: { x: 98, y: 192 }, cattree: { x: 98, y: 196 }, box: { x: 20, y: 184 } } };
    expect(perchPoints(layout, { scratcher: 1 })).toEqual([{ item: 'scratcher', x: 98, y: 159 }]);
    expect(perchPoints(layout, { cattree: 2 })).toEqual([
      { item: 'cattree', x: 98, y: 149 }, { item: 'cattree', x: 96, y: 169 },
    ]);
    expect(perchPoints(layout, { box: 3 })).toEqual([]);
  });
  it('yeni mekân eşyalarında da tünek var (yüzey: tuval yüksekliği − 1)', () => {
    const layout = { itemSlots: { scratcher_kafe: { x: 80, y: 172 }, cattree_cati: { x: 102, y: 170 }, scratcher_cati: { x: 82, y: 168 } } };
    expect(perchPoints(layout, { scratcher_kafe: 1 })).toEqual([{ item: 'scratcher_kafe', x: 80, y: 139 }]);
    expect(perchPoints(layout, { cattree_cati: 1 })).toEqual([
      { item: 'cattree_cati', x: 102, y: 123 }, { item: 'cattree_cati', x: 102, y: 143 },
    ]);
    expect(perchPoints(layout, { scratcher_cati: 1 })).toEqual([{ item: 'scratcher_cati', x: 82, y: 137 }]);
  });
});

describe('eşyaya dokunma', () => {
  const boxes = [
    { id: 'box', x0: 10, y0: 160, x1: 40, y1: 180, y: 180 },
    { id: 'cushion', x0: 20, y0: 170, x1: 48, y1: 190, y: 190 },
    { id: 'yarn', x0: 80, y0: 186, x1: 86, y1: 190, y: 190 },
  ];
  it('üst üste iki eşyada öndeki (tabanı aşağıda olan) seçilir', () => {
    expect(itemAt(boxes, 30, 175)).toBe('cushion');
    expect(itemAt(boxes, 12, 165)).toBe('box');
  });
  it('küçük eşyanın kutusu 10×10 olacak şekilde genişler', () => {
    expect(itemAt(boxes, 87, 184)).toBe('yarn');
    expect(itemAt(boxes, 83, 181)).toBe('yarn');
  });
  it('boşlukta null', () => {
    expect(itemAt(boxes, 100, 100)).toBeNull();
  });
});

describe('yavru takibi', () => {
  it('hız mesafeyle orantılı, sınırlı; çok yakınken 0', () => {
    expect(followSpeed(1)).toBe(0);
    expect(followSpeed(6)).toBeCloseTo(9);
    expect(followSpeed(100)).toBe(18);
  });
  it('anne 11 px/sn yürürken yavru durmadan aynı hızda izler', () => {
    let mother = 0; let kit = -20;
    const speeds = [];
    for (let i = 0; i < 300; i++) {
      mother += 11 / 60;
      const v = followSpeed(mother - kit);
      kit += v / 60;
      if (i > 120) speeds.push(v);
    }
    expect(Math.min(...speeds)).toBeGreaterThan(10);
  });
});

describe('kedi–eşya etkileşimi', () => {
  it('eşya türüne göre davranış', () => {
    expect(interactionFor('bowl_otel')).toMatchObject({ kind: 'beside', anim: 'eat', time: [4, 7] });
    expect(interactionFor('box_kafe')).toMatchObject({ kind: 'top', anim: 'sit', time: [6, 12] });
    expect(interactionFor('cushion')).toMatchObject({ kind: 'top', anim: 'lay', time: [8, 15] });
    expect(interactionFor('hammock_otel')).toMatchObject({ kind: 'top', anim: 'lay' });
    expect(interactionFor('yarn_bahce')).toMatchObject({ kind: 'beside', anim: 'stretch', then: 'meow', nudge: true });
    expect(interactionFor('scratcher')).toMatchObject({ kind: 'perch' });
    expect(interactionFor('cattree_otel')).toMatchObject({ kind: 'perch' });
    expect(interactionFor('cathouse')).toMatchObject({ kind: 'beside', anim: 'lick', time: [4, 8] });
    expect(interactionFor('cathouse_kafe')).toMatchObject({ kind: 'perch' }); // çatısına tırmanılan ev
    expect(interactionFor('telescope')).toMatchObject({ kind: 'beside', anim: 'sit', alt: 'meow', time: [3, 6] });
    expect(interactionFor('yok')).toBeNull();
  });
  it('oturma yüzeyi: orta yarı sütunların üst sınırı ortancası ile %60 genişliğe ulaşılan ilk satırın aşağıdakisi', () => {
    const img = (rows) => (x, y) => rows[y][x] === '#';
    expect(seatRow(img(['....', '.##.', '####']), 4, 3)).toBe(2); // minder: kedi biraz gömülür
    expect(seatRow(img(['..####..', '..####..', '########']), 8, 3)).toBe(2); // orta yarıyı kaplayan geniş kurdele
    expect(seatRow(img(['..#..', '..#..', '#####', '#####']), 5, 4)).toBe(2); // hediye kutusu: ortada kurdele
    expect(seatRow(img(['#...#', '#...#', '#.#.#', '##.##']), 5, 4)).toBe(3); // salıncak: sarkan bez
    expect(seatRow(img(['##.##', '##.##', '##.##']), 5, 3)).toBe(0); // boş sütun sayılmaz
    expect(seatRow(() => false, 4, 3)).toBe(0);
  });
});

describe('kedilerin dolaşma alanı', () => {
  it('yolun başladığı satıra kadar iner, üst sınır ve yanlar aynı kalır', () => {
    for (const v of Object.keys(VENUE_LAYOUT)) {
      const L = VENUE_LAYOUT[v];
      expect(walkZone(L)).toEqual({ ...L.zone, maxY: L.floor.maxY });
    }
    expect(walkZone(VENUE_LAYOUT.sokak).maxY).toBe(246);
    expect(walkZone(VENUE_LAYOUT.bahce).maxY).toBe(230);
  });
});


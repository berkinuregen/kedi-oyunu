import { describe, it, expect } from 'vitest';
import { pityLabel, stageKey, formatPct, albumBadge, growLabel } from '../src/ui/basket.js';
import { albumBonusPct } from '../src/ui/album.js';
import { createState } from '../src/core/state.js';

const make = (patch = {}) => ({ ...createState(0), ...patch });

describe('sepet arayüzü yardımcıları', () => {
  it('garanti sayacı kalan sepeti söyler, sıradaki garantiliyse bunu açıkça yazar', () => {
    expect(pityLabel(make({ basket: { paid: 0, free: 0, pity: 0 } }), 'tr')).toBe('Yeni kedi garantisine 10 sepet');
    expect(pityLabel(make({ basket: { paid: 0, free: 0, pity: 7 } }), 'tr')).toBe('Yeni kedi garantisine 3 sepet');
    expect(pityLabel(make({ basket: { paid: 0, free: 0, pity: 9 } }), 'en')).toBe('Next basket: new cat guaranteed!');
  });
  it('havuzdaki bütün kediler sendeyse garanti yazmaz', () => {
    const s = make({ breeds: ['sarman', 'siyah', 'tekir', 'kizil', 'siyam', 'krem'] });
    expect(pityLabel(s, 'tr')).toBe('Havuzdaki bütün kediler sende');
  });
  it('boy aşaması: 0–1★ yavru, 2–4★ genç, 5★ ve eski yetişkin tam boy', () => {
    const s = make({ stars: { a: 1, b: 2, c: 4, d: 5 }, legacyAdult: ['e'] });
    expect(['a', 'b', 'c', 'd', 'e', 'x'].map((id) => stageKey(s, id)))
      .toEqual(['stage.baby', 'stage.young', 'stage.young', 'stage.adult', 'stage.adult', 'stage.baby']);
  });
  it('yüzde dile göre yazılır', () => {
    expect(formatPct('tr', 60 / 88)).toBe('%68,2');
    expect(formatPct('en', 0.02)).toBe('2.0%');
  });
  it('albüm sekmesi rozeti: bedava sepet sayısı, 0 ise boş, 99 üstü kısaltılır', () => {
    expect(albumBadge(make({ basket: { paid: 0, free: 0, pity: 0 } }))).toBe('');
    expect(albumBadge(make({ basket: { paid: 0, free: 3, pity: 0 } }))).toBe('3');
    expect(albumBadge(make({ basket: { paid: 0, free: 140, pity: 0 } }))).toBe('99+');
  });
  it('albüm bonusu yıldız terimini de içerir (+%0,5 her yıldız)', () => {
    const s = make({ breeds: ['sarman', 'siyah'], achievements: ['a'], stars: { sarman: 4, siyah: 2 } });
    expect(albumBonusPct(s)).toBe(Math.round((1.02 * 1.02 * 1.03 - 1) * 100));
    expect(albumBonusPct(make({ stars: { sarman: 5 } }))).toBe(Math.round((1.01 * 1.025 - 1) * 100)); // 1 cins
  });
  it('büyüme etiketi: eski yetişkinde boy değişmez, yıldız kazanıldı yazar', () => {
    expect(growLabel('tr', 3, false)).toBe('Büyüdü! ★3');
    expect(growLabel('tr', 3, true)).toBe('Yıldız kazandı! ★3');
    expect(growLabel('en', 2, true)).toBe('Earned a star! ★2');
  });
});

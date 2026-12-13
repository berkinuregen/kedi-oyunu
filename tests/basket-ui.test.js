import { describe, it, expect } from 'vitest';
import { pityLabel, stageKey, formatPct } from '../src/ui/basket.js';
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
});

import { describe, it, expect } from 'vitest';
import BREEDS from '../src/data/breeds.json';
import { visibleCats, computeScale } from '../src/scene/layout.js';
import { makeState } from './helpers.js';

describe('sahne yerleşimi', () => {
  it('en fazla 6 kedi, en son açılanlar öncelikli', () => {
    const s = makeState({ breeds: BREEDS.map((b) => b.id) });
    const v = visibleCats(s);
    expect(v).toHaveLength(6);
    expect(v).toContain('altin');
    expect(v).not.toContain('sarman');
  });
  it('tek kedi varsa yalnızca o', () => {
    expect(visibleCats(makeState())).toEqual(['sarman']);
  });
  it('112×110 sahneyi sığdıran en büyük tam sayı ölçek', () => {
    expect(computeScale(390, 380)).toBe(3);
    expect(computeScale(100, 100)).toBe(1);
    expect(computeScale(1000, 300)).toBe(2);
  });
});

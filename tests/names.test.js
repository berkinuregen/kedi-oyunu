import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';
import { NAMES, pickName, ensureNames, catName } from '../src/core/names.js';
import { openBasket } from '../src/core/basket.js';
import { createGame } from '../src/game.js';

const NOW = 1_700_000_000_000;
const memStorage = (text = null) => ({ load: () => text, save() {}, backupCorrupt() {} });

describe('kedi isimleri', () => {
  it('havuzda istenen dört isim var', () => {
    for (const n of ['Melocat', 'Pırrrık', 'Eksen', 'Kirve']) expect(NAMES).toContain(n);
    expect(new Set(NAMES).size).toBe(NAMES.length);
  });
  it('kullanılmamış isim seçer; havuz biterse yine bir isim verir', () => {
    const s = createState(NOW);
    s.names = Object.fromEntries(NAMES.slice(1).map((n, i) => [`x${i}`, n]));
    expect(pickName(s, () => 0.5)).toBe(NAMES[0]);
    s.names.y = NAMES[0];
    expect(NAMES).toContain(pickName(s, () => 0.3));
  });
  it('yeni cins sepetten isimle gelir; tekrar çıkışta isim değişmez', () => {
    const s = createState(NOW); s.basket.free = 5;
    ensureNames(s, () => 0);
    let roll;
    do roll = openBasket(s, 'free', Math.random); while (!roll.isNew && s.basket.free > 0);
    if (roll.isNew) {
      expect(NAMES).toContain(s.names[roll.breed]);
      expect(roll.name).toBe(s.names[roll.breed]);
    }
    const before = { ...s.names };
    s.basket.free = 1; openBasket(s, 'free', () => 0.999);
    for (const k of Object.keys(before)) expect(s.names[k]).toBe(before[k]);
  });
  it('eski kayda isim verilir, kayıtta kalır; bozuk isim atılır', () => {
    const raw = JSON.parse(serialize(createState(NOW))); delete raw.names;
    const g = createGame({ storage: memStorage(JSON.stringify(raw)), now: NOW, rng: () => 0 });
    expect(NAMES).toContain(catName(g.state, 'sarman'));
    const back = deserialize(serialize(g.state), NOW).state;
    expect(back.names.sarman).toBe(g.state.names.sarman);
    raw.names = { sarman: 42, yokcins: 'Pamuk' };
    const d = deserialize(JSON.stringify(raw), NOW);
    expect(d.corrupt).toBe(false);
    expect(d.state.names).toEqual({});
  });
  it('yavrular isimle doğar ve kayıtta kalır', () => {
    const s = createState(NOW);
    s.kittens = [{ breed: 'sarman', born: NOW, name: 'Kirve' }];
    expect(deserialize(serialize(s), NOW).state.kittens[0].name).toBe('Kirve');
  });
});

describe('isim değiştirme', () => {
  it('sahip olunan kediye isim verir; boşlukları toplar, uzunluğu sınırlar', async () => {
    const { renameCat, NAME_MAX } = await import('../src/core/names.js');
    const s = createState(NOW);
    expect(renameCat(s, 'sarman', '  Tekir   Paşa ')).toBe(true);
    expect(s.names.sarman).toBe('Tekir Paşa');
    expect(renameCat(s, 'sarman', '   ')).toBe(false);
    expect(s.names.sarman).toBe('Tekir Paşa');
    expect(renameCat(s, 'siyam', 'Mia')).toBe(false);
    renameCat(s, 'sarman', 'x'.repeat(40));
    expect(s.names.sarman).toHaveLength(NAME_MAX);
    expect(deserialize(serialize(s), NOW).state.names.sarman).toBe(s.names.sarman);
  });
});

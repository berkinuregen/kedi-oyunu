import { describe, it, expect } from 'vitest';
import { createState, serialize } from '../src/core/state.js';
import { chooseSave } from '../src/core/cloudsave.js';

const NOW = 1_800_000_000_000;
const save = (lifetime, breeds = ['sarman']) => { const s = createState(NOW); s.lifetimeEarned = lifetime; s.breeds = breeds; return serialize(s); };

describe('iCloud kaydı seçimi', () => {
  it('iCloud kaydı yoksa ya da bozuksa telefondaki kullanılır', () => {
    expect(chooseSave(save(10), null, NOW).use).toBe('local');
    expect(chooseSave(save(10), '{bozuk', NOW).use).toBe('local');
  });
  it('telefonda kayıt yoksa ya da hiç oynanmamışsa iCloud kaydı sormadan yüklenir', () => {
    expect(chooseSave(null, save(500), NOW).use).toBe('cloud');
    expect(chooseSave(save(0), save(500), NOW).use).toBe('cloud');
  });
  it('iCloud kaydı daha ileriyse oyuncuya sorulur ve özet verilir', () => {
    const r = chooseSave(save(100), save(5000, ['sarman', 'siyah', 'tekir']), NOW);
    expect(r).toMatchObject({ use: 'ask', summary: { lifetime: 5000, breeds: 3 } });
  });
  it('telefondaki kayıt aynı ya da daha ileriyse telefondaki kullanılır', () => {
    expect(chooseSave(save(5000), save(5000), NOW).use).toBe('local');
    expect(chooseSave(save(9000), save(5000), NOW).use).toBe('local');
  });
});

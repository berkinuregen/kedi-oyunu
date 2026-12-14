import { describe, it, expect } from 'vitest';
import en from '../src/i18n/en.json';
import tr from '../src/i18n/tr.json';
import BREEDS from '../src/data/breeds.json';
import { ITEMS, VENUES } from '../src/data/items.js';
import { detectLang, t } from '../src/core/i18n.js';

describe('çeviri', () => {
  it('cihaz dilinden seçer', () => {
    expect(detectLang('tr-TR')).toBe('tr');
    expect(detectLang('en-US')).toBe('en');
    expect(detectLang('de')).toBe('en');
    expect(detectLang(undefined)).toBe('en');
  });
  it('iki dil aynı anahtarlara sahip', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
  });
  it('her eşya, mekân ve kedinin adı var', () => {
    for (const i of ITEMS) { expect(en).toHaveProperty(`item.${i.id}.name`); expect(en).toHaveProperty(`item.${i.id}.desc`); }
    for (const v of VENUES) expect(en).toHaveProperty(`venue.${v}`);
    for (const b of BREEDS) expect(en).toHaveProperty(`breed.${b.id}`);
  });
  it('yer tutucuları doldurur', () => {
    expect(t('tr', 'offline.body', { n: '3.2K' })).toContain('3.2K');
  });
  it('taşınma ve yenileme metinleri sayıyı içerir', () => {
    expect(t('tr', 'moved.refund', { n: '12K' })).toContain('12K');
    expect(t('en', 'moved.refund', { n: '12K' })).toContain('12K');
    expect(t('tr', 'renewed.body', { n: '12K' })).toContain('12K');
    expect(t('en', 'renewed.body', { n: '12K' })).toContain('12K');
  });
  it('"her eşyadan bir tane" başarımı otel kuralını anlatır', () => {
    expect(tr['ach.allItems.desc']).toMatch(/Otel/);
    expect(en['ach.allItems.desc']).toMatch(/Hotel/);
  });
  it('bilinmeyen anahtar kendini döndürür', () => {
    expect(t('en', 'yok.boyle')).toBe('yok.boyle');
  });
});

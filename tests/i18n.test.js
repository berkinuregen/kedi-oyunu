import { describe, it, expect } from 'vitest';
import en from '../src/i18n/en.json';
import tr from '../src/i18n/tr.json';
import es from '../src/i18n/es.json';
import de from '../src/i18n/de.json';
import fr from '../src/i18n/fr.json';
import pt from '../src/i18n/pt.json';
import itLang from '../src/i18n/it.json';
import BREEDS from '../src/data/breeds.json';
import { ITEMS, VENUES } from '../src/data/items.js';
import { detectLang, t } from '../src/core/i18n.js';

describe('çeviri', () => {
  it('cihaz dilinden seçer', () => {
    expect(detectLang('tr-TR')).toBe('tr');
    expect(detectLang('en-US')).toBe('en');
    expect(detectLang('de')).toBe('de');
    expect(detectLang('pt-BR')).toBe('pt');
    expect(detectLang('ja-JP')).toBe('en');
    expect(detectLang(undefined)).toBe('en');
  });
  it('bütün diller aynı anahtarlara ve aynı yer tutuculara sahip', () => {
    const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const d of [tr, es, de, fr, pt, itLang]) {
      expect(Object.keys(d).sort()).toEqual(Object.keys(en).sort());
      for (const k of Object.keys(en)) expect(ph(d[k]), k).toEqual(ph(en[k]));
    }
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

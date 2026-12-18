import { describe, it, expect } from 'vitest';
import { createState, serialize, deserialize } from '../src/core/state.js';
import { returnDelaySec, shouldAskNotify } from '../src/core/notify.js';

const NOW = 1_800_000_000_000;

describe('dönüş bildirimi', () => {
  it('bildirim ayarı başta sorulmamış (null) olur ve kayıtta korunur', () => {
    const s = createState(NOW);
    expect(s.settings.notify).toBe(null);
    s.settings.notify = true;
    expect(deserialize(serialize(s), NOW).state.settings.notify).toBe(true);
  });
  it('bozuk bildirim ayarı sorulmamışa döner', () => {
    const s = createState(NOW);
    const raw = JSON.parse(serialize(s)); raw.settings.notify = 'evet';
    expect(deserialize(JSON.stringify(raw), NOW).state.settings.notify).toBe(null);
  });
  it('bildirim, sen yokken kazancın dolduğu ana kurulur (8 saat, Gece ile 12)', () => {
    const s = createState(NOW);
    expect(returnDelaySec(s)).toBe(8 * 3600);
    s.breeds.push('gece');
    expect(returnDelaySec(s)).toBeGreaterThan(8 * 3600);
  });
  it('izin yalnızca uygulamada, daha önce sorulmadıysa ve ilk taşınmadan sonra sorulur', () => {
    const s = createState(NOW);
    expect(shouldAskNotify(s, { native: true, venue: 'bahce' })).toBe(true);
    expect(shouldAskNotify(s, { native: false, venue: 'bahce' })).toBe(false);
    expect(shouldAskNotify(s, { native: true, venue: null })).toBe(false);
    s.settings.notify = false;
    expect(shouldAskNotify(s, { native: true, venue: 'kafe' })).toBe(false);
  });
});

describe('müzik ayarı', () => {
  it('müzik başta açık olur, kapatılınca kayıtta kapalı kalır', () => {
    const s = createState(NOW);
    expect(s.settings.music).toBe(true);
    s.settings.music = false;
    expect(deserialize(serialize(s), NOW).state.settings.music).toBe(false);
  });
});

import { ITEMS, VENUES } from '../data/items.js';

export const SAVE_VERSION = 1;

export function createState(now) {
  return {
    version: SAVE_VERSION,
    purrs: 0,
    totalEarned: 0,
    items: Object.fromEntries(ITEMS.map((i) => [i.id, 0])),
    tapLevel: 0,
    venue: 'sokak',
    breeds: ['sarman'],
    kittens: [],
    grownCats: 0,
    lastSeen: now,
    settings: { sound: true, lang: null },
  };
}

export function serialize(state) {
  return JSON.stringify(state);
}

const okNumber = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Kayıt metnini oyun durumuna çevirir. Bozuk kayıt oyunu çökertmez: yeni oyun döner. */
export function deserialize(text, now) {
  const fresh = createState(now);
  if (text === null || text === undefined) return { state: fresh, corrupt: false };
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== 'object' || raw.version !== SAVE_VERSION) throw new Error('sürüm');
    const state = createState(now);
    for (const key of ['purrs', 'totalEarned', 'tapLevel', 'lastSeen', 'grownCats']) {
      if (key in raw) {
        if (!okNumber(raw[key])) throw new Error(key);
        state[key] = raw[key];
      }
    }
    if ('venue' in raw) {
      if (!VENUES.includes(raw.venue)) throw new Error('venue');
      state.venue = raw.venue;
    }
    if (raw.items && typeof raw.items === 'object') {
      for (const id of Object.keys(state.items)) {
        if (id in raw.items) {
          if (!okNumber(raw.items[id]) || !Number.isInteger(raw.items[id])) throw new Error(id);
          state.items[id] = raw.items[id];
        }
      }
    }
    if (Array.isArray(raw.breeds) && raw.breeds.every((b) => typeof b === 'string')) {
      state.breeds = [...new Set(['sarman', ...raw.breeds])];
    }
    if ('kittens' in raw) {
      const ok = Array.isArray(raw.kittens) && raw.kittens.every((k) => k && typeof k.breed === 'string' && okNumber(k.born));
      if (!ok) throw new Error('kittens');
      state.kittens = raw.kittens.slice(0, 3).map((k) => ({ breed: k.breed, born: k.born }));
    }
    if (raw.settings && typeof raw.settings === 'object') {
      if (typeof raw.settings.sound === 'boolean') state.settings.sound = raw.settings.sound;
      if (raw.settings.lang === 'en' || raw.settings.lang === 'tr') state.settings.lang = raw.settings.lang;
    }
    return { state, corrupt: false };
  } catch {
    return { state: fresh, corrupt: true };
  }
}

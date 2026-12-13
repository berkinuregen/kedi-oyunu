import { ITEMS, VENUES } from '../data/items.js';
import { ACHIEVEMENT_IDS } from './achievements.js';

export const SAVE_VERSION = 2;

export function createState(now) {
  return {
    version: SAVE_VERSION,
    purrs: 0,
    totalEarned: 0,
    lifetimeEarned: 0,
    paws: 0,
    bonusPaws: 0, // hediye (günlük ödül) patileri: kazanılan pati hesabına girmez
    items: Object.fromEntries(ITEMS.map((i) => [i.id, 0])),
    tapLevel: 0,
    venue: 'sokak',
    breeds: ['sarman'],
    kittens: [],
    grownCats: 0,
    lastSeen: now,
    settings: { sound: true, lang: null },
    upgrades: {},
    achievements: [],
    stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0 },
    daily: { lastDay: null, streak: 0 },
    frenzyUntil: 0,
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
    if (!raw || typeof raw !== 'object' || (raw.version !== 1 && raw.version !== SAVE_VERSION)) throw new Error('sürüm');
    const state = createState(now);
    for (const key of ['purrs', 'totalEarned', 'tapLevel', 'lastSeen', 'grownCats', 'lifetimeEarned', 'paws', 'bonusPaws', 'frenzyUntil']) {
      if (key in raw) {
        if (!okNumber(raw[key])) throw new Error(key);
        state[key] = raw[key];
      }
    }
    // v1 kaydında ömür boyu kazanç yoktu: bu turun kazancına eşitlenir
    if (!('lifetimeEarned' in raw)) state.lifetimeEarned = state.totalEarned;
    state.bonusPaws = Math.min(state.bonusPaws, state.paws); // hediye pati toplamdan fazla olamaz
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
    if ('upgrades' in raw) {
      const u = raw.upgrades;
      if (!u || typeof u !== 'object' || Array.isArray(u)) throw new Error('upgrades');
      for (const [id, tier] of Object.entries(u)) {
        if (!(id in state.items)) continue; // bilinmeyen eşya: sessizce atılır
        if (!Number.isInteger(tier) || tier < 0 || tier > 4) throw new Error('upgrades');
        if (tier > 0) state.upgrades[id] = tier;
      }
    }
    if ('achievements' in raw) {
      if (!Array.isArray(raw.achievements) || !raw.achievements.every((a) => typeof a === 'string')) throw new Error('achievements');
      state.achievements = [...new Set(raw.achievements)].filter((id) => ACHIEVEMENT_IDS.has(id)); // bilinmeyen kimlik atılır
    }
    if ('stats' in raw) {
      if (!raw.stats || typeof raw.stats !== 'object') throw new Error('stats');
      for (const key of Object.keys(state.stats)) {
        if (key in raw.stats) {
          if (!okNumber(raw.stats[key])) throw new Error('stats');
          state.stats[key] = raw.stats[key];
        }
      }
    }
    if ('daily' in raw) {
      const d = raw.daily;
      if (!d || typeof d !== 'object' || !okNumber(d.streak) || !(d.lastDay === null || typeof d.lastDay === 'string')) throw new Error('daily');
      state.daily = { lastDay: d.lastDay, streak: d.streak };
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

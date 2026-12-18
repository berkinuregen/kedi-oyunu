import { isLang } from './i18n.js';
import { ITEMS, VENUES } from '../data/items.js';
import BREEDS from '../data/breeds.json';
import { ACHIEVEMENT_IDS } from './achievements.js';
import { FREE_WELCOME, MAX_STARS } from './basket.js';
import { renewTo } from './renew.js';
import { cleanPlacements } from './placements.js';
import { defaultDungeon, sanitizeDungeon } from './dungeon.js';

export const SAVE_VERSION = 3; // 3: her mekânın kendi eşyaları (eski kayıtta eşyalar bir kez yenilenir)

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
    names: {}, // cins → kedinin ismi (yüklemede eksikler doldurulur)
    kittens: [],
    grownCats: 0,
    lastSeen: now,
    settings: { sound: true, lang: null, notify: null }, // notify: null = henüz sorulmadı
    upgrades: {},
    achievements: [],
    stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0, baskets: 0 },
    stars: {}, // cins → yıldız (0–5); yeni cinsler yavru başlar
    basket: { paid: 0, free: 0, pity: 0 }, // turdaki ücretli açılış, biriken bedava sepet, garanti sayacı
    legacyAdult: [], // sepet öncesi kayıttan gelen, tam boy kalan cinsler
    daily: { lastDay: null, streak: 0 },
    frenzyUntil: 0,
    dungeon: defaultDungeon(now),
    placements: {}, // mekân → eşya → {x, y}: oyuncunun sürükleyip bıraktığı konumlar
  };
}

export function serialize(state) {
  return JSON.stringify(state);
}

// tanınmayan cins (yeniden adlandırma, sürüm geri alma) çizimde çökme yaratmasın diye yüklemede atılır
const BREED_IDS = new Set(BREEDS.map((b) => b.id));

const validName = (n) => typeof n === 'string' && n.length > 0 && n.length <= 24;
const okNumber = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Kayıt metnini oyun durumuna çevirir. Bozuk kayıt oyunu çökertmez: yeni oyun döner. */
export function deserialize(text, now) {
  const fresh = createState(now);
  if (text === null || text === undefined) return { state: fresh, corrupt: false, welcome: false, renewed: 0 };
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== 'object' || ![1, 2, SAVE_VERSION].includes(raw.version)) throw new Error('sürüm');
    const state = createState(now);
    let welcome = false; // sepet öncesi kayıt: bir kerelik hoş geldin penceresi gösterilir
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
      state.breeds = [...new Set(['sarman', ...raw.breeds])].filter((b) => BREED_IDS.has(b));
    }
    if ('kittens' in raw) {
      const ok = Array.isArray(raw.kittens) && raw.kittens.every((k) => k && typeof k.breed === 'string' && okNumber(k.born));
      if (!ok) throw new Error('kittens');
      state.kittens = raw.kittens.filter((k) => BREED_IDS.has(k.breed)).slice(0, 3).map((k) => ({ breed: k.breed, born: k.born, ...(validName(k.name) ? { name: k.name } : {}) }));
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
    // sepet alanları şema sürümünü artırmadan eklendi: eksik → varsayılan, geçersiz → reddedilir
    if ('stars' in raw) {
      const st = raw.stars;
      if (!st || typeof st !== 'object' || Array.isArray(st)) throw new Error('stars');
      for (const [id, n] of Object.entries(st)) {
        if (!Number.isInteger(n) || n < 0 || n > MAX_STARS) throw new Error('stars');
        if (BREED_IDS.has(id)) state.stars[id] = n;
      }
    }
    if ('legacyAdult' in raw) {
      if (!Array.isArray(raw.legacyAdult) || !raw.legacyAdult.every((b) => typeof b === 'string')) throw new Error('legacyAdult');
      state.legacyAdult = [...new Set(raw.legacyAdult)].filter((b) => BREED_IDS.has(b));
    }
    if ('basket' in raw) {
      const b = raw.basket;
      if (!b || typeof b !== 'object' || !['paid', 'free', 'pity'].every((k) => okNumber(b[k]) && Number.isInteger(b[k]))) throw new Error('basket');
      state.basket = { paid: b.paid, free: b.free, pity: b.pity };
    } else {
      // sepet öncesi kayıt: açık cinsler tam boy kalır, bir kerelik hoş geldin sepetleri verilir.
      // `basket` alanı artık yazıldığı için bir sonraki yüklemede tekrar verilmez.
      if (!('legacyAdult' in raw)) state.legacyAdult = [...state.breeds];
      state.basket.free += FREE_WELCOME;
      welcome = true;
    }
    if (raw.names && typeof raw.names === 'object' && !Array.isArray(raw.names)) {
      for (const [b, n] of Object.entries(raw.names)) if (state.breeds.includes(b) && validName(n)) state.names[b] = n;
    }
    if ('dungeon' in raw) state.dungeon = sanitizeDungeon(raw.dungeon, now); // bozuksa varsayılan, kayıt bozuk sayılmaz
    if ('daily' in raw) {
      const d = raw.daily;
      if (!d || typeof d !== 'object' || !okNumber(d.streak) || !(d.lastDay === null || typeof d.lastDay === 'string')) throw new Error('daily');
      state.daily = { lastDay: d.lastDay, streak: d.streak };
    }
    if (raw.settings && typeof raw.settings === 'object') {
      if (typeof raw.settings.sound === 'boolean') state.settings.sound = raw.settings.sound;
      if (isLang(raw.settings.lang)) state.settings.lang = raw.settings.lang;
      if (typeof raw.settings.notify === 'boolean') state.settings.notify = raw.settings.notify;
    }
    // eşya yerleşimi şema sürümü artırmadan eklendi: bozuk girişler atılır, oyun bozulmaz
    state.placements = cleanPlacements(raw.placements);
    // mekân eşyaları öncesi kayıt: önceki mekânların eşyaları bir kez yenilenir (geri ödemeli)
    const renewed = raw.version < 3 && state.venue !== 'sokak' ? renewTo(state, state.venue) : 0;
    return { state, corrupt: false, welcome, renewed };
  } catch {
    return { state: fresh, corrupt: true, welcome: false, renewed: 0 };
  }
}

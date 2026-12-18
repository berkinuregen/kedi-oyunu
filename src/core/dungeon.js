// Zindan: koleksiyondan bir kedi seçilir, mırlamayla eğitilir, bölüm bölüm kat kat inilir.
// Her katta oyuncu bir taktik seçer; dövüş tur tabanlı ve sabit tohumla (aynı koşu → aynı sonuç) oynar.
import BREEDS from '../data/breeds.json';
import { productionPerSec, earn } from './economy.js';
import { grantFreeBaskets } from './basket.js';

export const ZONES = [
  { id: 'bodrum', enemies: ['fare'] },
  { id: 'kanal', enemies: ['fare', 'yarasa'] },
  { id: 'cati', enemies: ['yarasa', 'kuzgun'] },
  { id: 'arka', enemies: ['kuzgun', 'kopek'] },
  { id: 'kulube', enemies: ['kopek'] },
];
export const FLOORS = 10;
export const MAX_ENERGY = 3;
export const ENERGY_MS = 2 * 3600 * 1000;
export const MAX_TRAINING = 30;
export const TACTICS = ['pence', 'kacin', 'miyav'];
export const ENEMIES = { fare: { weak: 'kacin' }, yarasa: { weak: 'miyav' }, kuzgun: { weak: 'miyav' }, kopek: { weak: 'pence' } };
export const RARITY_POWER = { yaygin: 10, nadir: 14, epik: 20, efsane: 28 };
export const COLLAR_BONUS = 0.05;

const ENEMY_BASE = 7;
const ENEMY_GROWTH = 1.065; // son bölümün patronu, tam eğitilmiş 5★ efsane kediyle yenilebilsin
const MAX_TURNS = 15;
const HEAL = 0.2;
const RARITY = Object.fromEntries(BREEDS.map((b) => [b.id, b.rarity]));

export function defaultDungeon(now) {
  return { unlocked: false, cat: null, energy: MAX_ENERGY, energyAt: now, training: {}, best: {}, collars: [], run: null };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const zoneIds = new Set(ZONES.map((z) => z.id));

/** Kayıttan gelen zindan alanı: eksik ya da bozuksa varsayılan (bütün kayıt bozuk sayılmaz). */
export function sanitizeDungeon(raw, now) {
  const d = defaultDungeon(now);
  if (!raw || typeof raw !== 'object') return d;
  try {
    if (typeof raw.unlocked !== 'boolean' || !num(raw.energy) || !num(raw.energyAt)) throw new Error();
    if (!(raw.cat === null || (typeof raw.cat === 'string' && RARITY[raw.cat]))) throw new Error();
    for (const [k, v] of Object.entries(raw.best || {})) if (!zoneIds.has(k) || !Number.isInteger(v) || v < 0 || v > FLOORS) throw new Error();
    if (!Array.isArray(raw.collars) || !raw.collars.every((c) => zoneIds.has(c))) throw new Error();
    const r = raw.run;
    if (r !== null && !(r && Number.isInteger(r.zone) && ZONES[r.zone] && Number.isInteger(r.floor) && r.floor >= 1 && r.floor <= FLOORS
      && num(r.hp) && num(r.loot) && Number.isInteger(r.seed))) throw new Error();
    return {
      unlocked: raw.unlocked, cat: raw.cat, energy: Math.min(MAX_ENERGY, Math.floor(raw.energy)), energyAt: raw.energyAt,
      // bilinmeyen cins (yeniden adlandırma) ya da geçersiz seviye yalnız o satırı düşürür
      training: Object.fromEntries(Object.entries(raw.training && typeof raw.training === 'object' ? raw.training : {})
        .filter(([k, v]) => RARITY[k] && Number.isInteger(v) && v >= 0 && v <= MAX_TRAINING)),
      best: { ...raw.best }, collars: [...new Set(raw.collars)], run: r ? { ...r } : null,
    };
  } catch {
    return d;
  }
}

export const isUnlocked = (state) => Boolean(state.dungeon?.unlocked || state.venue !== 'sokak');
export const activeCat = (state) => (state.breeds.includes(state.dungeon.cat) ? state.dungeon.cat : state.breeds[0]);
/** Zindan kedisini seçer; koşu sürerken değiştirilemez. */
export function pickCat(state, breed) {
  if (state.dungeon.run || !state.breeds.includes(breed)) return false;
  state.dungeon.cat = breed;
  return true;
}
export const collarMult = (state) => 1 + COLLAR_BONUS * (state.dungeon?.collars?.length || 0);

export function catPower(state, breed) {
  const stars = state.stars?.[breed] || 0;
  const lvl = state.dungeon.training[breed] || 0;
  return (RARITY_POWER[RARITY[breed]] || 10) * (1 + 0.2 * stars) * (1 + 0.1 * lvl);
}
export const maxHp = (state, breed) => Math.round(5 * catPower(state, breed));

export function trainCost(state, breed) {
  const lvl = state.dungeon.training[breed] || 0;
  return Math.ceil(Math.max(100, productionPerSec(state, { frenzy: false }) * 60) * 1.4 ** lvl);
}

export function train(state, breed) {
  const lvl = state.dungeon.training[breed] || 0;
  if (!state.breeds.includes(breed) || lvl >= MAX_TRAINING) return false;
  const cost = trainCost(state, breed);
  if (state.purrs < cost) return false;
  state.purrs -= cost;
  state.dungeon.training[breed] = lvl + 1;
  return true;
}

/** Zamanla dolan enerji; saat geri alınırsa dolum noktası şimdiye çekilir. */
export function syncEnergy(d, now) {
  if (d.energyAt > now) d.energyAt = now;
  if (d.energy >= MAX_ENERGY) { d.energy = MAX_ENERGY; d.energyAt = now; return d; }
  const gained = Math.floor((now - d.energyAt) / ENERGY_MS);
  if (gained > 0) {
    d.energy = Math.min(MAX_ENERGY, d.energy + gained);
    d.energyAt = d.energy >= MAX_ENERGY ? now : d.energyAt + gained * ENERGY_MS;
  }
  return d;
}
/** Bir sonraki enerjiye kalan ms (dolu ise 0). */
export const nextEnergyMs = (d, now) => (d.energy >= MAX_ENERGY ? 0 : Math.max(0, d.energyAt + ENERGY_MS - now));

export const zoneOpen = (state, i) => i === 0 || (state.dungeon.best[ZONES[i - 1]?.id] || 0) >= FLOORS;

export function startRun(state, zone, now, seed) {
  const d = state.dungeon;
  if (!isUnlocked(state) || d.run || !ZONES[zone] || !zoneOpen(state, zone)) return false;
  syncEnergy(d, now);
  if (d.energy < 1) return false;
  if (d.energy >= MAX_ENERGY) d.energyAt = now;
  d.energy -= 1;
  d.unlocked = true;
  d.cat = activeCat(state);
  d.run = { zone, floor: 1, hp: maxHp(state, d.cat), loot: 0, seed: seed | 0 };
  return true;
}

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function currentEnemy(state) {
  const r = state.dungeon.run;
  if (!r) return null;
  const z = ZONES[r.zone];
  const boss = r.floor === FLOORS;
  const pick = rng(r.seed + r.zone * 101 + r.floor * 7919);
  const type = boss ? z.enemies.at(-1) : z.enemies[Math.floor(pick() * z.enemies.length)];
  const e = ENEMY_BASE * ENEMY_GROWTH ** (r.zone * FLOORS + r.floor - 1);
  return { type, boss, hp: Math.round(3.5 * e * (boss ? 2 : 1)), atk: 0.9 * e * (boss ? 1.3 : 1) };
}

// derin bölüm daha çok öder: bodrum ×1 … köpek kulübesi ×2
const floorLoot = (state, zone, floor, boss) =>
  Math.round(Math.max(50, productionPerSec(state, { frenzy: false }) * (120 + 18 * floor)) * (boss ? 2 : 1) * (1 + 0.25 * zone));

/**
 * Bu katın dövüşü. turns: [{who:'cat'|'enemy', dmg, stun?}]; sonuç koşuya işlenir.
 * Kazanınca kat ilerler (patronda bölüm biter, ganimet verilir); kaybedince ganimetin yarısı verilir.
 */
export function fight(state, tactic) {
  const d = state.dungeon;
  const r = d.run;
  if (!r || !TACTICS.includes(tactic)) return null;
  if (!state.breeds.includes(d.cat)) d.cat = activeCat(state); // bozuk kayıt: koşuda kedi yok
  const enemy = currentEnemy(state);
  const right = ENEMIES[enemy.type].weak === tactic;
  const cat = d.cat;
  const atk = catPower(state, cat) * ({ pence: 1, kacin: 0.8, miyav: 0.7 }[tactic]) * (right ? 1.5 : 1);
  const taken = tactic === 'kacin' ? 0.5 : 1;
  const roll = rng(r.seed ^ (r.zone * 1009 + r.floor * 31337));
  let eHp = enemy.hp;
  let hp = r.hp;
  const turns = [];
  for (let i = 0; i < MAX_TURNS && eHp > 0 && hp > 0; i++) {
    const dmg = Math.max(1, Math.round(atk * (0.85 + 0.3 * roll())));
    eHp -= dmg;
    const stun = tactic === 'miyav' && i % 2 === 0;
    turns.push({ who: 'cat', dmg, ...(stun ? { stun: true } : {}) });
    if (eHp <= 0 || stun) continue;
    const hit = Math.max(1, Math.round(enemy.atk * taken * (0.85 + 0.3 * roll())));
    hp -= hit;
    turns.push({ who: 'enemy', dmg: hit });
  }
  const zoneId = ZONES[r.zone].id;
  if (eHp > 0) { // kedi yoruldu
    const kept = Math.floor(r.loot / 2);
    earn(state, kept);
    d.run = null;
    return { won: false, enemy, turns, loot: kept };
  }
  const gained = floorLoot(state, r.zone, r.floor, enemy.boss);
  r.loot += gained;
  d.best[zoneId] = Math.max(d.best[zoneId] || 0, r.floor);
  if (enemy.boss) {
    const collar = !d.collars.includes(zoneId);
    if (collar) d.collars.push(zoneId);
    grantFreeBaskets(state, 1);
    const loot = r.loot;
    earn(state, loot);
    d.run = null;
    return { won: true, cleared: true, collar, enemy, turns, gained, loot };
  }
  const max = maxHp(state, cat);
  r.floor += 1;
  r.hp = Math.min(max, Math.max(1, hp) + Math.round(HEAL * max));
  return { won: true, cleared: false, enemy, turns, gained, loot: r.loot };
}

/** Koşudan ganimetle dön. */
export function leaveRun(state) {
  const r = state.dungeon.run;
  if (!r) return 0;
  earn(state, r.loot);
  state.dungeon.run = null;
  return r.loot;
}

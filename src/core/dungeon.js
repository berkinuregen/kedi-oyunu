// Zindan: koleksiyondan bir kedi seçilir, seviye atlar, eşya takar, bölüm bölüm kat kat iner.
// Dövüş tur tur: düşman sıradaki hamlesini gösterir, oyuncu Pençe / Kaçın / Miyav-şok / Yetenek seçer.
// Her şey sabit tohumla oynar (aynı koşu → aynı sonuç); yarım dövüş kayıttan aynı turda sürer.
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
export const MAX_LEVEL = 50;
export const INV_MAX = 30;
export const ACTIONS = ['pence', 'kacin', 'miyav', 'yetenek'];
export const SLOTS = ['tasma', 'pencelik', 'zil']; // can, saldırı, kritik
export const ITEM_RARITIES = ['yaygin', 'nadir', 'epik', 'efsane'];
export const COLLAR_BONUS = 0.05;

/** Düşman özellikleri: hizli (normal saldırı 2×0,6), kacak (%25 ıska), dalis (güçlü daha sık), zirh (alınan ×0,7). */
export const ENEMIES = { fare: { trait: 'hizli' }, yarasa: { trait: 'kacak' }, kuzgun: { trait: 'dalis' }, kopek: { trait: 'zirh' } };

/** Cins yetenekleri (dövüş başına bir kez). */
export const ABILITY = {
  sarman: 'ziyafet', krem: 'ziyafet', cikolata: 'ziyafet',
  siyam: 'cift', tekir: 'cift', lila: 'cift',
  sfenks: 'kritik', altin: 'kritik',
  siyah: 'gorunmez', gece: 'gorunmez', duman: 'gorunmez',
  kraliyet: 'korkut', rusmavisi: 'korkut',
  kizil: 'tirmala', bulut: 'tirmala',
  beyaz: 'kalkan', inci: 'kalkan',
};

const BASE = { yaygin: [50, 10], nadir: [60, 12], epik: [75, 15], efsane: [95, 19] }; // [can, saldırı]
const RARITY = Object.fromEntries(BREEDS.map((b) => [b.id, b.rarity]));
const ITEM_MULT = { yaygin: 1, nadir: 1.5, epik: 2.2, efsane: 3.2 };
const CRIT_BY_RARITY = { yaygin: 2, nadir: 3, epik: 5, efsane: 8 }; // zil: kritik yüzdesi
const ENEMY_GROWTH = 1.06;
const HEAL_BETWEEN = 0.2;
const zoneIds = new Set(ZONES.map((z) => z.id));

// ---------- kayıt ----------

export function defaultDungeon(now) {
  return {
    unlocked: false, cat: null, energy: MAX_ENERGY, energyAt: now, xp: {}, best: {}, collars: [],
    items: [], equip: {}, nextItem: 1, run: null,
  };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const validItem = (i) => i && Number.isInteger(i.id) && i.id > 0 && SLOTS.includes(i.slot) && ITEM_RARITIES.includes(i.rarity) && num(i.value);
const INTENTS = ['attack', 'heavy', 'prep', 'super', 'heal', 'stunned'];

function validRun(r) {
  if (!(r && Number.isInteger(r.zone) && ZONES[r.zone] && Number.isInteger(r.floor) && r.floor >= 1 && r.floor <= FLOORS
    && num(r.hp) && num(r.loot) && Number.isInteger(r.seed))) return null;
  const run = { zone: r.zone, floor: r.floor, hp: r.hp, loot: r.loot, seed: r.seed };
  // zindan 1 koşusu (tur alanları yok): dövüş bu katın başından kurulur
  if (Number.isInteger(r.turn) && num(r.foeHp) && INTENTS.includes(r.intent)) {
    Object.assign(run, {
      turn: r.turn, foeHp: r.foeHp, intent: r.intent, charged: Boolean(r.charged), abilityUsed: Boolean(r.abilityUsed),
      fx: Object.fromEntries(['invis', 'scared', 'bleed', 'shield'].map((k) => [k, Number.isInteger(r.fx?.[k]) ? r.fx[k] : 0])),
    });
  }
  return run;
}

/** Kayıttan gelen zindan alanı: her parça ayrı denetlenir; bozuk parça yalnız kendini varsayılana döndürür. */
export function sanitizeDungeon(raw, now) {
  const d = defaultDungeon(now);
  if (!raw || typeof raw !== 'object') return d;
  if (typeof raw.unlocked === 'boolean') d.unlocked = raw.unlocked;
  if (typeof raw.cat === 'string' && RARITY[raw.cat]) d.cat = raw.cat;
  if (num(raw.energy) && num(raw.energyAt)) { d.energy = Math.min(MAX_ENERGY, Math.floor(raw.energy)); d.energyAt = raw.energyAt; }
  for (const [k, v] of Object.entries(obj(raw.xp))) if (RARITY[k] && num(v)) d.xp[k] = Math.floor(v);
  // zindan 1: eğitim seviyesi L → seviye 1+L
  for (const [k, v] of Object.entries(obj(raw.training))) {
    if (RARITY[k] && Number.isInteger(v) && v >= 0 && !(k in d.xp)) d.xp[k] = xpTotalFor(Math.min(MAX_LEVEL, 1 + v));
  }
  for (const [k, v] of Object.entries(obj(raw.best))) if (zoneIds.has(k) && Number.isInteger(v) && v >= 0 && v <= FLOORS) d.best[k] = v;
  if (Array.isArray(raw.collars)) d.collars = [...new Set(raw.collars.filter((c) => zoneIds.has(c)))];
  if (Array.isArray(raw.items)) d.items = raw.items.filter(validItem).slice(0, INV_MAX).map((i) => ({ id: i.id, slot: i.slot, rarity: i.rarity, value: i.value }));
  const ids = new Set(d.items.map((i) => i.id));
  for (const [breed, slots] of Object.entries(obj(raw.equip))) {
    if (!RARITY[breed]) continue;
    for (const [slot, id] of Object.entries(obj(slots))) {
      if (SLOTS.includes(slot) && ids.has(id) && d.items.find((i) => i.id === id).slot === slot) (d.equip[breed] ||= {})[slot] = id;
    }
  }
  d.nextItem = Math.max(Number.isInteger(raw.nextItem) ? raw.nextItem : 1, ...d.items.map((i) => i.id + 1), 1);
  d.run = validRun(raw.run);
  return d;
}

// ---------- kedi ----------

export const isUnlocked = (state) => Boolean(state.dungeon?.unlocked || state.venue !== 'sokak');
export const activeCat = (state) => (state.breeds.includes(state.dungeon.cat) ? state.dungeon.cat : state.breeds[0]);
export const abilityOf = (breed) => ABILITY[breed] || 'ziyafet';

/** Kedi seçer; koşu sürerken değiştirilemez. */
export function pickCat(state, breed) {
  if (state.dungeon.run || !state.breeds.includes(breed)) return false;
  state.dungeon.cat = breed;
  return true;
}

const needFor = (level) => Math.round(10 * level ** 1.5);
/** Bu seviyeye ulaşmak için gereken toplam XP. */
export function xpTotalFor(level) {
  let t = 0;
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) t += needFor(l);
  return t;
}
/** Toplam XP → seviye, seviyedeki ilerleme ve sonraki seviye için gereken. */
export function levelOf(xp) {
  let level = 1;
  let rest = xp || 0;
  while (level < MAX_LEVEL && rest >= needFor(level)) { rest -= needFor(level); level += 1; }
  return { level, into: level >= MAX_LEVEL ? 0 : rest, need: level >= MAX_LEVEL ? 0 : needFor(level) };
}

export function equippedItems(state, breed) {
  const slots = state.dungeon.equip[breed] || {};
  return Object.fromEntries(SLOTS.map((s) => [s, state.dungeon.items.find((i) => i.id === slots[s]) || null]));
}

/** Kedinin zindan istatistikleri ve nereden geldikleri. */
export function catStats(state, breed) {
  const [baseHp, baseAtk] = BASE[RARITY[breed]] || BASE.yaygin;
  const stars = state.stars?.[breed] || 0;
  const { level } = levelOf(state.dungeon.xp[breed]);
  const starMult = 1 + 0.15 * stars;
  const levelMult = Math.round((1 + 0.08 * (level - 1)) * 100) / 100;
  const eq = equippedItems(state, breed);
  const equip = { hp: eq.tasma?.value || 0, atk: eq.pencelik?.value || 0, crit: (eq.zil?.value || 0) / 100 };
  return {
    level, stars,
    hp: Math.round(baseHp * starMult * levelMult) + equip.hp,
    atk: Math.round(baseAtk * starMult * levelMult) + equip.atk,
    crit: Math.round((0.05 + equip.crit) * 1000) / 1000,
    parts: { baseHp, baseAtk, starMult, levelMult, equip },
  };
}

export function trainCost(state, breed) {
  const { level } = levelOf(state.dungeon.xp[breed]);
  return Math.ceil(Math.max(100, productionPerSec(state, { frenzy: false }) * 60) * 1.15 ** (level - 1));
}

/** Mırlamayla bir seviye atlatır. */
export function train(state, breed) {
  const { level } = levelOf(state.dungeon.xp[breed]);
  if (!state.breeds.includes(breed) || level >= MAX_LEVEL) return false;
  const cost = trainCost(state, breed);
  if (state.purrs < cost) return false;
  state.purrs -= cost;
  state.dungeon.xp[breed] = xpTotalFor(level + 1);
  return true;
}

// ---------- ekipman ----------

export function equip(state, breed, itemId) {
  const item = state.dungeon.items.find((i) => i.id === itemId);
  if (!item || !state.breeds.includes(breed)) return false;
  for (const slots of Object.values(state.dungeon.equip)) if (slots[item.slot] === itemId) delete slots[item.slot];
  (state.dungeon.equip[breed] ||= {})[item.slot] = itemId;
  return true;
}
export function unequip(state, breed, slot) {
  if (state.dungeon.equip[breed]) delete state.dungeon.equip[breed][slot];
}
export const salvageValue = (state, item) => Math.round(Math.max(50, productionPerSec(state, { frenzy: false }) * 30) * ITEM_MULT[item.rarity]);
export function salvage(state, itemId) {
  const item = state.dungeon.items.find((i) => i.id === itemId);
  if (!item) return 0;
  for (const slots of Object.values(state.dungeon.equip)) if (slots[item.slot] === itemId) delete slots[item.slot];
  state.dungeon.items = state.dungeon.items.filter((i) => i !== item);
  const v = salvageValue(state, item);
  earn(state, v);
  return v;
}

function makeItem(state, level, rand, boss) {
  const w = boss ? [20, 45, 27, 8] : [60, 28, 10, 2];
  let x = rand() * 100;
  let ri = 0;
  while (ri < 3 && x >= w[ri]) { x -= w[ri]; ri += 1; }
  const rarity = ITEM_RARITIES[ri];
  const slot = SLOTS[Math.floor(rand() * SLOTS.length)];
  const s = ENEMY_GROWTH ** level;
  const value = slot === 'zil' ? CRIT_BY_RARITY[rarity] : Math.round((slot === 'tasma' ? 8 : 2) * s * ITEM_MULT[rarity]);
  return { id: state.dungeon.nextItem++, slot, rarity, value };
}

// ---------- enerji ve bölümler ----------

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
export const nextEnergyMs = (d, now) => (d.energy >= MAX_ENERGY ? 0 : Math.max(0, d.energyAt + ENERGY_MS - now));
export const zoneOpen = (state, i) => i === 0 || (state.dungeon.best[ZONES[i - 1]?.id] || 0) >= FLOORS;

// ---------- dövüş ----------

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
const turnRng = (r, salt = 0) => rng((r.seed ^ (r.zone * 1009 + r.floor * 31337 + (r.turn || 0) * 7919 + salt * 104729)) >>> 0);
const levelIndex = (r) => r.zone * FLOORS + r.floor - 1;

export function currentEnemy(state) {
  const r = state.dungeon.run;
  if (!r) return null;
  const z = ZONES[r.zone];
  const boss = r.floor === FLOORS;
  const type = boss ? z.enemies.at(-1) : z.enemies[Math.floor(rng(r.seed + r.zone * 101 + r.floor * 7919)() * z.enemies.length)];
  const s = ENEMY_GROWTH ** levelIndex(r);
  return { type, boss, trait: ENEMIES[type].trait, maxHp: Math.round(30 * s * (boss ? 2.5 : 1)), atk: 6 * s * (boss ? 1.4 : 1) };
}

function rollIntent(state) {
  const r = state.dungeon.run;
  if (r.charged) { r.charged = false; return 'super'; }
  const e = currentEnemy(state);
  const w = { attack: 5, heavy: e.trait === 'dalis' ? 4 : 2, prep: 2, heal: e.boss && r.foeHp < e.maxHp * 0.6 ? 1.5 : 0 };
  let x = turnRng(r, 1)() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(w)) { if (x < v) return k; x -= v; }
  return 'attack';
}

function beginFight(state) {
  const r = state.dungeon.run;
  Object.assign(r, { turn: 0, foeHp: currentEnemy(state).maxHp, charged: false, abilityUsed: false, fx: { invis: 0, scared: 0, bleed: 0, shield: 0 } });
  r.hp = Math.min(r.hp, catStats(state, activeCat(state)).hp); // eski kayıttan gelen can yeni azamiyi aşmasın
  r.intent = rollIntent(state);
}

/** Dövüş ekranı için anlık durum. */
export function fightView(state) {
  const r = state.dungeon.run;
  if (!r) return null;
  if (r.turn === undefined) beginFight(state);
  const cat = activeCat(state);
  const st = catStats(state, cat);
  return {
    enemy: currentEnemy(state), foeHp: r.foeHp, intent: r.intent, catHp: r.hp, catMax: st.hp, atk: st.atk, crit: st.crit,
    cat, ability: abilityOf(cat), abilityUsed: r.abilityUsed, fx: { ...r.fx }, zone: r.zone, floor: r.floor, loot: r.loot,
  };
}

export function startRun(state, zone, now, seed) {
  const d = state.dungeon;
  if (!isUnlocked(state) || d.run || !ZONES[zone] || !zoneOpen(state, zone)) return false;
  syncEnergy(d, now);
  if (d.energy < 1) return false;
  if (d.energy >= MAX_ENERGY) d.energyAt = now;
  d.energy -= 1;
  d.unlocked = true;
  d.cat = activeCat(state);
  d.run = { zone, floor: 1, hp: catStats(state, d.cat).hp, loot: 0, seed: seed | 0 };
  beginFight(state);
  return true;
}

const floorLoot = (state, r, boss) =>
  Math.round(Math.max(50, productionPerSec(state, { frenzy: false }) * (120 + 18 * r.floor)) * (boss ? 2 : 1) * (1 + 0.25 * r.zone));
const floorXp = (r, boss) => Math.round(6 * ENEMY_GROWTH ** levelIndex(r)) * (boss ? 4 : 1);

/**
 * Bir tur oynar. events: [{who:'cat'|'foe', kind, dmg?, crit?, heal?}], outcome: null | 'won' | 'cleared' | 'lost'.
 * Kazanınca: xp, levelUp, gained, loot, item?, salvaged?; bölüm bitince collar; kayıpta loot = kurtarılan yarı.
 */
export function act(state, action) {
  const d = state.dungeon;
  const r = d.run;
  if (!r || !ACTIONS.includes(action)) return null;
  if (r.turn === undefined) beginFight(state);
  if (action === 'yetenek' && r.abilityUsed) return null;
  if (!state.breeds.includes(d.cat)) d.cat = activeCat(state);
  const cat = d.cat;
  const st = catStats(state, cat);
  const enemy = currentEnemy(state);
  const rand = turnRng(r, 2);
  const events = [];

  const hit = (mult, { pierce = false, dodgeable = true } = {}) => {
    if (dodgeable && enemy.trait === 'kacak' && rand() < 0.25) { events.push({ who: 'cat', kind: 'miss' }); return; }
    const crit = rand() < st.crit;
    let dmg = st.atk * mult * (crit ? 2 : 1) * (0.9 + 0.2 * rand());
    if (enemy.trait === 'zirh' && !crit && !pierce) dmg *= 0.7;
    dmg = Math.max(1, Math.round(dmg));
    r.foeHp = Math.max(0, r.foeHp - dmg);
    events.push({ who: 'cat', kind: 'hit', dmg, crit });
  };

  // 1) kedinin hamlesi
  if (action === 'pence') hit(1);
  else if (action === 'kacin') { hit(0.5); events.push({ who: 'cat', kind: 'dodge' }); }
  else if (action === 'miyav') {
    hit(0.3, { dodgeable: false });
    if (r.intent === 'prep' || r.intent === 'heal') { r.intent = 'stunned'; r.charged = false; events.push({ who: 'foe', kind: 'stunned' }); }
  } else {
    r.abilityUsed = true;
    const ab = abilityOf(cat);
    events.push({ who: 'cat', kind: 'ability', ability: ab });
    if (ab === 'ziyafet') { const h = Math.round(st.hp * 0.4); r.hp = Math.min(st.hp, r.hp + h); events.push({ who: 'cat', kind: 'heal', heal: h }); }
    else if (ab === 'cift') { hit(1); hit(1); }
    else if (ab === 'kritik') {
      const dmg = Math.round(st.atk * 3);
      r.foeHp = Math.max(0, r.foeHp - dmg);
      events.push({ who: 'cat', kind: 'hit', dmg, crit: true });
    } else if (ab === 'gorunmez') r.fx.invis = 2;
    else if (ab === 'korkut') r.fx.scared = 2;
    else if (ab === 'tirmala') { r.fx.bleed = 3; hit(0.5, { pierce: true }); }
    else if (ab === 'kalkan') r.fx.shield = 3;
  }
  // kanama (zırh deler)
  if (r.foeHp > 0 && r.fx.bleed > 0) {
    r.fx.bleed -= 1;
    const dmg = Math.max(1, Math.round(st.atk * 0.5));
    r.foeHp = Math.max(0, r.foeHp - dmg);
    events.push({ who: 'foe', kind: 'bleed', dmg });
  }
  if (r.foeHp <= 0) return win(state, events, enemy, st);

  // 2) düşmanın hamlesi
  if (r.fx.scared > 0) { r.fx.scared -= 1; events.push({ who: 'foe', kind: 'scared' }); }
  else if (r.intent === 'stunned') { /* miyav-şok iptal etti */ }
  else if (r.intent === 'prep') { r.charged = true; events.push({ who: 'foe', kind: 'prep' }); }
  else if (r.intent === 'heal') {
    const h = Math.round(enemy.maxHp * 0.25);
    r.foeHp = Math.min(enemy.maxHp, r.foeHp + h);
    events.push({ who: 'foe', kind: 'heal', heal: h });
  } else {
    const mults = r.intent === 'heavy' ? [2] : r.intent === 'super' ? [3] : enemy.trait === 'hizli' ? [0.6, 0.6] : [1];
    for (const m of mults) {
      if (r.fx.invis > 0) { r.fx.invis -= 1; events.push({ who: 'foe', kind: 'miss' }); continue; }
      let dmg = enemy.atk * m * (0.9 + 0.2 * rand());
      if (action === 'kacin') dmg *= 0.25;
      if (r.fx.shield > 0) dmg *= 0.4;
      dmg = Math.max(1, Math.round(dmg));
      r.hp = Math.max(0, r.hp - dmg);
      events.push({ who: 'foe', kind: 'hit', dmg, heavy: m >= 2 });
    }
  }
  if (r.fx.shield > 0) r.fx.shield -= 1;

  if (r.hp <= 0) {
    const kept = Math.floor(r.loot / 2);
    earn(state, kept);
    d.run = null;
    return { events, outcome: 'lost', loot: kept };
  }
  r.turn += 1;
  r.intent = rollIntent(state);
  return { events, outcome: null };
}

function win(state, events, enemy, st) {
  const d = state.dungeon;
  const r = d.run;
  const cat = d.cat;
  const zoneId = ZONES[r.zone].id;
  const before = levelOf(d.xp[cat]).level;
  const xp = floorXp(r, enemy.boss);
  d.xp[cat] = (d.xp[cat] || 0) + xp;
  const after = levelOf(d.xp[cat]).level;
  const gained = floorLoot(state, r, enemy.boss);
  r.loot += gained;
  d.best[zoneId] = Math.max(d.best[zoneId] || 0, r.floor);
  const res = { events, xp, levelUp: after > before ? after : 0, gained };
  // eşya: kat %15, patron kesin; çanta doluysa hemen mırlamaya bozulur
  const rand = turnRng(r, 3);
  if (enemy.boss || rand() < 0.15) {
    const item = makeItem(state, levelIndex(r), rand, enemy.boss);
    if (d.items.length >= INV_MAX) { res.salvaged = salvageValue(state, item); earn(state, res.salvaged); } else d.items.push(item);
    res.item = item;
  }
  if (enemy.boss) {
    res.collar = !d.collars.includes(zoneId);
    if (res.collar) d.collars.push(zoneId);
    grantFreeBaskets(state, 1);
    earn(state, r.loot);
    res.loot = r.loot;
    d.run = null;
    return { ...res, outcome: 'cleared' };
  }
  // sonraki kat: can %20 dolar; seviye atladıysa artan azami can da eklenir
  const max = catStats(state, cat).hp;
  r.hp = Math.min(max, Math.max(1, r.hp) + Math.round(HEAL_BETWEEN * max) + (max - st.hp));
  r.floor += 1;
  beginFight(state);
  return { ...res, loot: r.loot, outcome: 'won' };
}

/** Önerilen hamle (Otomatik düğmesi ve denge simülasyonu). */
export function autoAction(state) {
  const v = fightView(state);
  if (!v) return 'pence';
  const ab = v.ability;
  const danger = v.intent === 'heavy' || v.intent === 'super';
  if (!v.abilityUsed) {
    if (ab === 'ziyafet' && v.catHp < v.catMax * 0.45) return 'yetenek';
    if (['gorunmez', 'kalkan', 'korkut'].includes(ab) && danger) return 'yetenek';
    if (['cift', 'kritik', 'tirmala'].includes(ab) && v.foeHp > v.atk * 1.5) return 'yetenek';
  }
  if (danger) return 'kacin';
  if (v.intent === 'prep' || v.intent === 'heal') return 'miyav';
  return 'pence';
}

/** Koşudan ganimetle dön. */
export function leaveRun(state) {
  const r = state.dungeon.run;
  if (!r) return 0;
  earn(state, r.loot);
  state.dungeon.run = null;
  return r.loot;
}

import { writeFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import {
  itemCost, itemMultiplier, productionPerSec, tapValue, tapUpgradeCost,
  buyItem, buyTapUpgrade, earn,
} from '../src/core/economy.js';
import { availableUpgrades, buyUpgrade } from '../src/core/upgrades.js';
import { moveVenue, nextVenue, venueCost } from '../src/core/progress.js';
import { VENUES, itemsOfVenue } from '../src/data/items.js';
import { pawsAvailable, adopt } from '../src/core/prestige.js';
import { checkAchievements } from '../src/core/achievements.js';
import { openBasket, basketPrice, basketPool, grantFreeBaskets } from '../src/core/basket.js';
import { makeState } from './helpers.js';

const BASKET_SHARE = 0.1; // sim oyuncu gelirinin %10'unu sepete ayırır

/** Tohumlu rastgele sayı üreteci (mulberry32) — sim her çalıştırmada aynı sonucu versin. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sim oyuncunun sepet davranışı: gelirin payını biriktirir, fiyata ulaşınca açar; bedava sepetleri hemen açar. */
function basketBot(rng) {
  const bot = { budget: 0, firstPaidAt: null, opened: 0 };
  bot.step = (s, income, t) => {
    bot.budget += income * BASKET_SHARE;
    while (s.basket.free > 0) { openBasket(s, 'free', rng); bot.opened += 1; }
    const price = basketPrice(s);
    // ilk sepet oyuncunun ilk hedefi: bütçe beklemeden, mırlama yetince alınır
    const first = bot.firstPaidAt === null && s.purrs >= price;
    if (first || (bot.budget >= price && s.purrs >= price)) {
      bot.budget = first ? 0 : Math.max(0, bot.budget - price);
      openBasket(s, 'paid', rng);
      bot.opened += 1;
      if (bot.firstPaidAt === null) bot.firstPaidAt = t;
    } // fiyat artar: bir sonraki adımda yeniden bakılır
  };
  return bot;
}

const TAPS_PER_SEC = 2;

/**
 * Oyuncunun mekân kararı: bu turdaki kazancı mekânın fiyatına ulaşınca (eskiden kendiliğinden taşındığı an)
 * eşya almayı bırakıp biriktirir, para yetince taşınır. saving: o adımda alışveriş yapılmaz.
 */
function venueStep(s) {
  const next = nextVenue(s);
  if (!next || s.totalEarned < venueCost(next, s)) return { saving: false, venue: null };
  const r = moveVenue(s);
  return { saving: !r, venue: r?.venue ?? null };
}

/** Saniyede 2 dokunan, her an en verimli hedefi (eşya, geliştirme, sevgi eli) bekleyip alan oyuncu. */
function simulate(maxMinutes, seed = 2024) {
  const s = makeState();
  const unlockedAt = {};
  const dt = 0.1;
  const bot = basketBot(seeded(seed));
  const watch = []; // taşınmadan hemen önceki ve 60 sn sonraki üretim
  unlockedAt.moves = watch;
  for (let t = 0; t < maxMinutes * 60; t += dt) {
    const income = (productionPerSec(s) + TAPS_PER_SEC * tapValue(s)) * dt;
    earn(s, income);
    const before = productionPerSec(s, { frenzy: false });
    const { venue, saving } = venueStep(s); // taşınınca eski eşyalar yenilenir, harcanan geri gelir
    if (venue) {
      unlockedAt[venue] = t / 60;
      grantFreeBaskets(s, 1); // yeni mekâna ilk ulaşma bedava sepet verir
      watch.push({ venue, at: t, before });
    }
    for (const w of watch) if (w.after === undefined && t - w.at >= 120) w.after = productionPerSec(s, { frenzy: false });
    if (saving) continue; // mekân için biriktirir
    bot.step(s, income, t);
    if (bot.firstPaidAt === null) continue; // oyuncu ilk sepet için biriktirir
    // en iyi kazanç/fiyat oranlı hedef
    let best = null;
    for (const item of itemsOfVenue(s.venue)) {
      const owned = s.items[item.id];
      const gain = (owned + 1) * item.pps * itemMultiplier(owned + 1) - owned * item.pps * itemMultiplier(owned);
      const cost = itemCost(item, owned);
      if (!best || gain / cost > best.ratio) best = { ratio: gain / cost, buy: () => buyItem(s, item.id) };
    }
    // geliştirme: eşyanın şimdiki üretimini ikiye katlar
    for (const up of availableUpgrades(s)) {
      const item = ITEMS.find((i) => i.id === up.itemId);
      const owned = s.items[item.id];
      const gain = owned * item.pps * itemMultiplier(owned) * 2 ** (s.upgrades[item.id] || 0);
      if (!best || gain / up.cost > best.ratio) best = { ratio: gain / up.cost, buy: () => buyUpgrade(s, up.itemId) };
    }
    const tapGain = TAPS_PER_SEC * 2 ** s.tapLevel;
    if (tapGain / tapUpgradeCost(s.tapLevel) > best.ratio) best = { buy: () => buyTapUpgrade(s) };
    while (best.buy()) { /* bekleyen hedef alınabildikçe al */ }
    if (unlockedAt.kafe) break;
  }
  unlockedAt.firstBasketMin = bot.firstPaidAt === null ? null : bot.firstPaidAt / 60;
  unlockedAt.breedsAtKafe = s.breeds.length;
  unlockedAt.firstTourPool = basketPool({ ...s, venue: 'bahce' }).length; // sokak + bahçe havuzu
  unlockedAt.ownedFirstTour = s.breeds.filter((b) => basketPool({ ...s, venue: 'bahce' }).includes(b)).length;
  unlockedAt.baskets = bot.opened;
  return unlockedAt;
}

describe('oyun dengesi', () => {
  const result = simulate(400);
  const seedsOwned = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => simulate(400, seed).ownedFirstTour);
  if (process.env.SIM_LOG) console.log('tohumlara göre', seedsOwned.join(','), 'ilk sepet dk', result.firstBasketMin.toFixed(2), 'sepet', result.baskets, 'kafe dk', result.kafe.toFixed(0));
  it('bahçe 10–25 dakikada açılır', () => {
    expect(result.bahce).toBeGreaterThanOrEqual(10);
    expect(result.bahce).toBeLessThanOrEqual(25);
  });
  it('ilk ücretli sepet ilk 2 dakikada alınabilir', () => {
    expect(result.firstBasketMin).not.toBeNull();
    expect(result.firstBasketMin).toBeLessThanOrEqual(2);
  });
  it('ilk turda kafeye varmadan sokak + bahçe havuzunun çoğu (≥ 7/10) toplanır', () => {
    expect(result.firstTourPool).toBe(10);
    expect(result.ownedFirstTour).toBeGreaterThanOrEqual(7);
  });
  it('taşınma üretimi yarıdan fazla düşürmez (ilk tur)', () => {
    expect(result.moves.length).toBeGreaterThan(0);
    for (const m of result.moves.filter((x) => x.after !== undefined)) expect(m.after).toBeGreaterThanOrEqual(0.5 * m.before);
  });
  // kedi ödülleri (2026-12-17) ilk turu hızlandırdı: kafe ~108 dk
  it('kafe 90–300 dakikada açılır', () => {
    expect(result.kafe).toBeGreaterThanOrEqual(90);
    expect(result.kafe).toBeLessThanOrEqual(300);
  });
});

/** Açgözlü alıcı hedefini alır (tek adımda bekleyen en verimli şey). */
function greedyBuy(s, tapsPerSec) {
  let best = null;
  for (const item of itemsOfVenue(s.venue)) {
    const owned = s.items[item.id];
    const gain = (owned + 1) * item.pps * itemMultiplier(owned + 1) - owned * item.pps * itemMultiplier(owned);
    const cost = itemCost(item, owned);
    if (!best || gain / cost > best.ratio) best = { ratio: gain / cost, buy: () => buyItem(s, item.id) };
  }
  for (const up of availableUpgrades(s)) {
    const item = ITEMS.find((i) => i.id === up.itemId);
    const owned = s.items[item.id];
    const gain = owned * item.pps * itemMultiplier(owned) * 2 ** (s.upgrades[item.id] || 0);
    if (!best || gain / up.cost > best.ratio) best = { ratio: gain / up.cost, buy: () => buyUpgrade(s, up.itemId) };
  }
  const tapGain = tapsPerSec * 2 ** s.tapLevel;
  if (tapGain / tapUpgradeCost(s.tapLevel) > best.ratio) best = { buy: () => buyTapUpgrade(s) };
  while (best.buy()) { /* alınabildikçe al */ }
}

/** Çok turlu oyun: pati ≥ max(5, mevcut/2) olunca sahiplendirir; 0.5 dokunuş/sn; adım 2 sn. */
function simulateRuns(maxHours) {
  const s = makeState();
  const dt = Number(process.env.SIM_DT) || 2;
  const out = { firstAdoptionH: null, venueH: {}, adoptions: [], moves: [] };
  const bot = basketBot(seeded(7));
  for (let t = 0; t < maxHours * 3600; t += dt) {
    const income = (productionPerSec(s) + 0.5 * tapValue(s)) * dt;
    earn(s, income);
    s.stats.taps += 0.5 * dt;
    // oyuncunun kazanacağı başarımlar (yavru, günlük seri, altın kedi hesaba katılmaz: temkinli yaklaşım)
    checkAchievements(s);
    const before = productionPerSec(s, { frenzy: false });
    const { venue: v, saving } = venueStep(s);
    if (v) {
      grantFreeBaskets(s, 1);
      out.achievements = s.achievements.length;
      out.venueH[`${v}@${s.stats.adoptions}`] = t / 3600;
      if (!(v in out.venueH)) out.venueH[v] = t / 3600;
      out.moves.push({ venue: v, at: t, before });
    }
    for (const w of out.moves) if (w.after === undefined && t - w.at >= 120) w.after = productionPerSec(s, { frenzy: false });
    if (s.venue === 'otel') break;
    if (pawsAvailable(s) >= Math.max(5, s.paws / 2)) {
      const n = adopt(s, 0);
      if (out.firstAdoptionH === null) out.firstAdoptionH = t / 3600;
      out.adoptions.push({ h: Math.round(t / 360) / 10, got: n, paws: s.paws });
    }
    if (saving) continue; // mekân için biriktirir
    bot.step(s, income, t);
    if (bot.firstPaidAt !== null) greedyBuy(s, 0.5); // ilk sepet için biriktirme
  }
  return out;
}

describe('çok turlu denge (sahiplendirme)', () => {
  const r = simulateRuns(Number(process.env.SIM_H) || 300);
  if (process.env.SIM_LOG) writeFileSync(process.env.SIM_LOG, JSON.stringify(r));
  it('ilk sahiplendirme 6–20 saatte olur', () => {
    expect(r.firstAdoptionH).toBeGreaterThanOrEqual(6);
    expect(r.firstAdoptionH).toBeLessThanOrEqual(20);
  });
  // kedi ödülleri (2026-12-17) kalıcı cins bonusuyla oteli ~60 saate çekti
  it('Kedi Oteli 50–250 saatte açılır (başarım ve cins bonuslu)', () => {
    expect(r.venueH.otel).toBeGreaterThanOrEqual(50);
    expect(r.venueH.otel).toBeLessThanOrEqual(250);
  });
  it('taşınma üretimi yarıdan fazla düşürmez (çok tur)', () => {
    for (const m of r.moves.filter((x) => x.after !== undefined)) expect(m.after).toBeGreaterThanOrEqual(0.5 * m.before);
  });
  it('Çatı Katı Kedi Otelinden önce açılır', () => {
    expect(r.venueH.cati).toBeLessThan(r.venueH.otel);
  });
}, 120_000);

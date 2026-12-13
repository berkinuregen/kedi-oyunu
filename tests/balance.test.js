import { writeFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { ITEMS } from '../src/data/items.js';
import {
  itemCost, itemMultiplier, productionPerSec, tapValue, tapUpgradeCost,
  isVenueOpen, buyItem, buyTapUpgrade, earn,
} from '../src/core/economy.js';
import { availableUpgrades, buyUpgrade } from '../src/core/upgrades.js';
import { VENUE_THRESHOLDS } from '../src/core/progress.js';
import { VENUES } from '../src/data/items.js';
import { pawsAvailable, adopt } from '../src/core/prestige.js';
import { checkAchievements } from '../src/core/achievements.js';
import { makeState } from './helpers.js';

const TAPS_PER_SEC = 2;
const THRESHOLDS = [['bahce', 5e4], ['kafe', 2e8]];

/** Saniyede 2 dokunan, her an en verimli hedefi (eşya, geliştirme, sevgi eli) bekleyip alan oyuncu. */
function simulate(maxMinutes) {
  const s = makeState();
  const unlockedAt = {};
  const dt = 0.1;
  for (let t = 0; t < maxMinutes * 60; t += dt) {
    earn(s, (productionPerSec(s) + TAPS_PER_SEC * tapValue(s)) * dt);
    for (const [venue, need] of THRESHOLDS) {
      if (!unlockedAt[venue] && s.totalEarned >= need) { s.venue = venue; unlockedAt[venue] = t / 60; }
    }
    // en iyi kazanç/fiyat oranlı hedef
    let best = null;
    for (const item of ITEMS) {
      if (!isVenueOpen(s, item.venue)) continue;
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
  return unlockedAt;
}

describe('oyun dengesi', () => {
  const result = simulate(400);
  it('bahçe 10–25 dakikada açılır', () => {
    expect(result.bahce).toBeGreaterThanOrEqual(10);
    expect(result.bahce).toBeLessThanOrEqual(25);
  });
  it('kafe 120–300 dakikada açılır', () => {
    expect(result.kafe).toBeGreaterThanOrEqual(120);
    expect(result.kafe).toBeLessThanOrEqual(300);
  });
});

/** Açgözlü alıcı hedefini alır (tek adımda bekleyen en verimli şey). */
function greedyBuy(s, tapsPerSec) {
  let best = null;
  for (const item of ITEMS) {
    if (!isVenueOpen(s, item.venue)) continue;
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
  const out = { firstAdoptionH: null, venueH: {}, adoptions: [] };
  for (let t = 0; t < maxHours * 3600; t += dt) {
    earn(s, (productionPerSec(s) + 0.5 * tapValue(s)) * dt);
    s.stats.taps += 0.5 * dt;
    // oyuncunun kazanacağı başarımlar (yavru, günlük seri, altın kedi hesaba katılmaz: temkinli yaklaşım)
    checkAchievements(s);
    for (const v of VENUES) {
      const need = VENUE_THRESHOLDS[v];
      if (need !== undefined && s.totalEarned >= need && VENUES.indexOf(v) > VENUES.indexOf(s.venue)) {
        s.venue = v;
        out.achievements = s.achievements.length;
        out.venueH[`${v}@${s.stats.adoptions}`] = t / 3600;
        if (!(v in out.venueH)) out.venueH[v] = t / 3600;
      }
    }
    if (s.venue === 'otel') break;
    if (pawsAvailable(s) >= Math.max(5, s.paws / 2)) {
      const n = adopt(s, 0);
      if (out.firstAdoptionH === null) out.firstAdoptionH = t / 3600;
      out.adoptions.push({ h: Math.round(t / 360) / 10, got: n, paws: s.paws });
    }
    greedyBuy(s, 0.5);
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
  it('Kedi Oteli 100–250 saatte açılır (başarım bonuslu)', () => {
    expect(r.venueH.otel).toBeGreaterThanOrEqual(100);
    expect(r.venueH.otel).toBeLessThanOrEqual(250);
  });
  it('Çatı Katı Kedi Otelinden önce açılır', () => {
    expect(r.venueH.cati).toBeLessThan(r.venueH.otel);
  });
}, 120_000);

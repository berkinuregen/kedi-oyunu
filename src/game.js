import VENUE_LAYOUT from './data/venues.json';
import { placeItem, resetPlacements } from './core/placements.js';
import { ITEMS, VENUES, itemsOfVenue } from './data/items.js';
import { createState, serialize, deserialize } from './core/state.js';
import {
  productionPerSec, tapValue, buyItem, buyTapUpgrade, earn, isVenueOpen, itemMultiplier, MILESTONES, bulkCost, buyCount,
} from './core/economy.js';
import { formatNumber } from './core/format.js';
import { checkUnlocks, moveVenue, nextVenue, venueCost } from './core/progress.js';
import { offlineEarnings } from './core/offline.js';
import { t } from './core/i18n.js';
import { availableUpgrades, buyUpgrade } from './core/upgrades.js';
import { pawsAvailable, nextPawAt, adopt } from './core/prestige.js';
import { checkAchievements } from './core/achievements.js';
import { claimDaily, dailyPreview } from './core/daily.js';
import { openBasket, grantFreeBaskets } from './core/basket.js';
import { pickName, ensureNames, renameCat } from './core/names.js';
import { train, startRun, act, leaveRun, pickCat, equip, unequip, salvage } from './core/dungeon.js';
import { frenzyMs, goldenPerFree, pawMult } from './core/perks.js';
import { shouldBirth, birthKitten, growKittens, passerbyBonus } from './core/kittens.js';

/** Altın kedi coşkusunun süresi (ms). */
export const FRENZY_MS = 30_000; // varsayılan; Duman ile uzar (perks.frenzyMs)
const MAX_STEP = 1; // sn — sekme arka plandan dönünce dev bir adım atılmasın

export function createGame({ storage, now, rng = Math.random }) {
  const text = storage.load();
  const loaded = deserialize(text, now);
  if (loaded.corrupt) storage.backupCorrupt(text);
  // kayıtta ileri bir coşku bitişi (saat oynaması) varsa en çok bir coşku süresi kalır
  ensureNames(loaded.state, rng); // eski kayıt / ilk oyun: kedilere isim
  loaded.state.frenzyUntil = Math.min(loaded.state.frenzyUntil, now + frenzyMs(loaded.state));
  const listeners = {};
  const emit = (event, payload) => (listeners[event] || []).forEach((fn) => fn(payload));

  let skipNextTick = false; // resume() araya giren süreyi zaten saydı

  const game = {
    state: loaded.state,
    /** Sepet öncesi kayıt ilk kez yüklendi: arayüz hoş geldin penceresini gösterir. */
    welcome: loaded.welcome,
    /** Eski kayıtta eşyalar yenilendiyse geri verilen mırlama (arayüz bir kez bildirir). */
    renewedOnLoad: loaded.renewed || 0,
    on(event, fn) { (listeners[event] ||= []).push(fn); },

    /** Sıradaki mekânı satın alıp taşınır (bir bedava sepet verir); para yetmezse null. */
    moveVenue() {
      const r = moveVenue(game.state);
      if (!r) return null;
      grantFreeBaskets(game.state, 1);
      emit('freeBasket', { n: 1, reason: 'venue' });
      emit('unlock', r);
      game.unlocks();
      return r;
    },

    // zindan (mantık core/dungeon.js'te)
    dungeonTrain(breed) { return train(game.state, breed); },
    dungeonPick(breed) { return pickCat(game.state, breed); },
    dungeonEnter(zone, nowMs) { return startRun(game.state, zone, nowMs, Math.floor(rng() * 2 ** 31)); },
    dungeonAct(action) {
      const r = act(game.state, action);
      if (r?.outcome === 'cleared') emit('freeBasket', { n: 1, reason: 'dungeon' });
      game.unlocks();
      return r;
    },
    renameCat(breed, name) { return renameCat(game.state, breed, name); },
    dungeonLeave() { return leaveRun(game.state); },
    dungeonEquip(breed, id) { return !game.state.dungeon.run && equip(game.state, breed, id); },
    dungeonUnequip(breed, slot) { if (!game.state.dungeon.run) unequip(game.state, breed, slot); },
    dungeonSalvage(id) { return game.state.dungeon.run ? 0 : salvage(game.state, id); },

    unlocks() {
      const r = checkUnlocks(game.state);
      for (const k of growKittens(game.state, game.state.lastSeen)) emit('grown', k);
      // başarımlar tek yerden denetlenir: sayaçlar artınca ilgili işlem unlocks() çağırır
      for (const id of checkAchievements(game.state)) emit('achievement', id);
      return r;
    },

    /** Eşyayı bulunulan mekânda yeni yerine koyar (w: görsel genişliği); kaydedilen konum ya da null. */
    moveItem(itemId, pos, w) {
      const venue = game.state.venue;
      return placeItem(game.state, venue, itemId, pos, w);
    },

    /** Bulunulan mekânın eşya düzenini varsayılana döndürür. */
    resetLayout() {
      resetPlacements(game.state, game.state.venue);
    },

    /** Test için mırlama ekler (yalnızca geliştirme sürümünde düğmesi görünür). */
    addPurrs(amount) {
      earn(game.state, amount);
      game.unlocks();
    },

    /** Kedi Sepeti açar ('paid' mırlamayla, 'free' bedava). Yetmezse null; başarılıysa 'basket' olayı yayar. */
    openBasket(kind) {
      const roll = openBasket(game.state, kind, rng);
      if (!roll) return null;
      emit('basket', roll);
      game.unlocks();
      return roll;
    },

    /** Test için bedava sepet ekler (yalnızca geliştirme sürümünde düğmesi görünür). */
    grantFreeBaskets(n) {
      grantFreeBaskets(game.state, n);
    },

    /** Poşetli yoldan geçene dokunuldu. */
    passerby() {
      const amount = passerbyBonus(game.state);
      game.state.stats.passerby += 1;
      earn(game.state, amount);
      game.unlocks();
      return amount;
    },

    /** Altın kediye dokunuldu: 30 sn üretim ×5 (oyun saati lastSeen ile ölçülür). */
    golden(nowMs) {
      game.state.frenzyUntil = nowMs + frenzyMs(game.state);
      game.state.stats.golden += 1;
      if (game.state.stats.golden % goldenPerFree(game.state) === 0) {
        grantFreeBaskets(game.state, 1);
        emit('freeBasket', { n: 1, reason: 'golden' });
      }
      emit('golden');
      game.unlocks();
    },

    tick(dtSec) {
      if (skipNextTick) { skipNextTick = false; return; }
      const dt = Math.min(Math.max(dtSec, 0), MAX_STEP);
      earn(game.state, productionPerSec(game.state) * dt);
      game.state.lastSeen += dt * 1000;
      game.unlocks();
    },

    tap() {
      const amount = tapValue(game.state);
      game.state.stats.taps += 1;
      earn(game.state, amount);
      game.unlocks();
      return amount;
    },

    /** n tane alır (toplu alım: ya hepsi ya hiçbiri); her 10. alımdaki yavru tek tek doğar. */
    buy(itemId, n = 1) {
      const item = ITEMS.find((i) => i.id === itemId);
      if (!item || n < 1 || game.state.purrs < bulkCost(item, game.state.items[itemId] || 0, n)) return false;
      for (let k = 0; k < n; k++) {
        if (!buyItem(game.state, itemId)) break;
        if (shouldBirth(game.state.items[itemId])) {
          const breeds = game.state.breeds;
          const kitten = birthKitten(game.state, breeds[Math.floor(rng() * breeds.length)], game.state.lastSeen, pickName(game.state, rng));
          if (kitten) {
            game.state.stats.kittensBorn += 1;
            emit('kitten', kitten);
          }
        }
      }
      emit('purchase', itemId);
      game.unlocks();
      return true;
    },

    buyUpgrade(itemId) {
      if (!buyUpgrade(game.state, itemId)) return false;
      emit('purchase', itemId);
      emit('upgrade', { itemId, tier: game.state.upgrades[itemId] });
      game.unlocks();
      return true;
    },

    buyTap() {
      if (!buyTapUpgrade(game.state)) return false;
      emit('purchase', 'tap');
      game.unlocks();
      return true;
    },

    /** Kedileri sahiplendirir (prestij). Alınan pati sayısı; 0 ise hiçbir şey olmaz. */
    adopt(nowMs) {
      const n = adopt(game.state, nowMs);
      if (n > 0) {
        emit('adopt', n);
        game.unlocks();
        game.save(nowMs);
      }
      return n;
    },

    /** Bugünün ödülü alınabilir mi? { day, amount, paw } ya da null (durumu değiştirmez). */
    dailyAvailable(nowMs) { return dailyPreview(game.state, nowMs); },

    /** Günlük ödülü alır; aynı gün ya da saat geri alınmışsa null. */
    claimDaily(nowMs) {
      const r = claimDaily(game.state, nowMs);
      if (!r) return null;
      emit('daily', r);
      if (r.day === 7) emit('freeBasket', { n: 1, reason: 'daily' });
      game.unlocks(); // 7 günlük seri başarımı
      game.save(nowMs);
      return r;
    },

    /** Test: seriyi bir gün geri iter; sonraki kontrol bir sonraki seri gününü verir. */
    advanceDay() {
      const d = game.state.daily;
      if (!d.lastDay) return;
      const t = Date.parse(`${d.lastDay}T00:00:00Z`) - 86_400_000;
      d.lastDay = new Date(t).toISOString().slice(0, 10);
    },

    /** Test için altın pati ekler (yalnızca geliştirme sürümünde düğmesi görünür). */
    addPaw() {
      game.state.paws += 1;
      game.state.bonusPaws = (game.state.bonusPaws || 0) + 1;
      game.unlocks();
    },

    resume(nowMs) {
      const r = offlineEarnings(game.state, nowMs);
      earn(game.state, r.amount);
      game.state.lastSeen = nowMs;
      // saat geri alınırsa coşku uzamasın
      game.state.frenzyUntil = Math.min(game.state.frenzyUntil, nowMs + frenzyMs(game.state));
      skipNextTick = true;
      game.unlocks();
      if (r.seconds > 0) emit('offline', r);
      return r;
    },

    save(nowMs) {
      // lastSeen'i oyun döngüsü (tick) ve resume ilerletir; kayıt onu şimdiye çekmez.
      // Çekseydi arka plandaki sekmenin aralıklı kaydı "sen yokken" süresini silerdi.
      game.state.lastSeen = Math.min(game.state.lastSeen, nowMs);
      storage.save(serialize(game.state));
    },

    reset(nowMs) {
      game.state = { ...createState(nowMs), settings: { ...game.state.settings } };
      game.save(nowMs);
    },
  };
  return game;
}

/** Geliştirmeler şeridi: en fazla 4 satır, ucuzdan pahalıya. */
export const MAX_UPGRADE_ROWS = 4;
export function upgradeRows(state, lang) {
  return availableUpgrades(state).slice(0, MAX_UPGRADE_ROWS).map((u) => ({
    id: u.itemId,
    tier: u.tier,
    name: t(lang, 'upgrade.name', { item: t(lang, `item.${u.itemId}.name`) }),
    cost: u.cost,
    affordable: state.purrs >= u.cost,
  }));
}

/** Sıradaki mekânın satırı (eşya listesinin üstünde); otelde null. */
export function venueRow(state, lang) {
  const venue = nextVenue(state);
  if (!venue) return null;
  const cost = venueCost(venue, state);
  return {
    venue,
    name: t(lang, 'venueBuy.name', { venue: t(lang, `venue.${venue}`) }),
    effect: t(lang, 'venueBuy.effect'),
    detail: t(lang, 'venueBuy.detail'),
    cost,
    affordable: state.purrs >= cost,
  };
}

/** Eşya listesinin ekranda gösterilecek hali: güncel mekânın eşyaları ve sonraki mekânın kendi eşyaları (kilitli). */
export function shopRows(state, lang, mode = 1) {
  const next = VENUES[VENUES.indexOf(state.venue) + 1];
  const preview = next ? itemsOfVenue(next).filter((i) => i.base === i.id) : [];
  return [...itemsOfVenue(state.venue), ...preview].map((item) => {
    const owned = state.items[item.id] || 0;
    const count = buyCount(item, owned, state.purrs, mode);
    const cost = bulkCost(item, owned, count);
    const locked = !isVenueOpen(state, item.venue);
    return {
      id: item.id,
      count,
      name: t(lang, `item.${item.id}.name`),
      desc: t(lang, `item.${item.id}.desc`),
      owned,
      cost,
      affordable: !locked && state.purrs >= cost,
      locked,
      ...itemEffect(item, owned, lang),
      lockedLabel: locked ? t(lang, 'locked', { venue: t(lang, `venue.${item.venue}`) }) : '',
    };
  });
}

/** Eşyanın ne işe yaradığını anlatan iki satır. */
function itemEffect(item, owned, lang) {
  const each = item.pps * itemMultiplier(owned);
  const effect = t(lang, 'effect.each', { n: formatNumber(each) });
  // eşya artık cins açmıyor (cinsler Kedi Sepeti'nden gelir): ilk alımdan önce eşyanın kısa tanıtımı
  if (owned === 0) return { effect, detail: t(lang, `item.${item.id}.desc`) };
  const next = MILESTONES.find((m) => m > owned);
  const total = formatNumber(owned * each);
  const detail = next
    ? t(lang, 'effect.totalMilestone', { n: total, m: next })
    : t(lang, 'effect.total', { n: total });
  return { effect, detail };
}

/** Sevgi eli satırı: dokunma değeri şimdi → sonraki seviyede. */
export function tapRow(state, lang) {
  const now = 2 ** state.tapLevel;
  return { effect: t(lang, 'tapUpgrade.effect', { a: formatNumber(now), b: formatNumber(now * 2) }) };
}

/** Sahiplendirme kartı: alınabilir pati, şimdiki bonus ve sonraki pati için kalan kazanç. */
export function adoptRow(state, lang) {
  const gain = pawsAvailable(state);
  const bonusPct = Math.round(100 * (pawMult(state) - 1));
  return {
    gain,
    enabled: gain > 0,
    bonusPct,
    newBonusPct: Math.round(100 * (pawMult(state, (state.paws || 0) + gain) - 1)),
    remaining: Math.max(0, nextPawAt(state) - state.lifetimeEarned),
    title: t(lang, 'adopt.title'),
  };
}

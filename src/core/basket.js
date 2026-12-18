/** Kedi Sepeti: nadirliğe göre ağırlıklı çekiliş, fiyat, yıldız, garanti ve bedava sepetler. */
import BREEDS from '../data/breeds.json';
import { pickName } from './names.js';
import { VENUES } from '../data/items.js';
import { productionPerSec } from './economy.js';
import { basketDiscount, pityAt } from './perks.js';

export const RARITIES = ['yaygin', 'nadir', 'epik', 'efsane'];
export const RARITY_WEIGHTS = { yaygin: 60, nadir: 28, epik: 10, efsane: 2 };

export const MAX_STARS = 5;
export const PITY_AT = 9; // bu sayaçta açılan sepet yeni cins garanti eder
export const FREE_WELCOME = 3; // eski kayıtlara bir kerelik hediye
export const GOLDEN_PER_FREE = 5; // her 5. altın kedi dokunuşu bir bedava sepet (Lila ile 3: perks.goldenPerFree)

// Fiyat sabitleri: denge simülasyonuyla ayarlandı (başlangıç önerisi 120 sn / 1.35 idi; ilk turda
// havuzun ≥ 7/10'unu toplamak için 20 sn / 1.15 gerekti, bkz. tests/balance.test.js)
export const PRICE_FLOOR = 100;
export const PRICE_SECONDS = 20;
export const PRICE_GROWTH = 1.15;

const BREED_BY_ID = Object.fromEntries(BREEDS.map((b) => [b.id, b]));
const venueIndex = (v) => VENUES.indexOf(v);

/** Turda ulaşılan mekâna kadar (dahil) havuza giren cinsler. */
export function basketPool(state) {
  const reached = venueIndex(state.venue);
  return BREEDS.filter((b) => venueIndex(b.pool) <= reached).map((b) => b.id);
}

/** Aday cinslerden nadirlik → ağırlık; cinsi olmayan nadirlik çıkarılır, kalanlar toplam 1 olacak biçimde normalize edilir. */
function normalizedWeights(candidates) {
  const present = RARITIES.filter((r) => candidates.some((id) => BREED_BY_ID[id].rarity === r));
  const total = present.reduce((sum, r) => sum + RARITY_WEIGHTS[r], 0);
  return Object.fromEntries(RARITIES.map((r) => [r, present.includes(r) ? RARITY_WEIGHTS[r] / total : 0]));
}

/** Albümde gösterilen gerçek oranlar: { yaygin, nadir, epik, efsane }, toplam 1. */
export function basketOdds(state) {
  return normalizedWeights(basketPool(state));
}

export function totalStars(state) {
  return Object.values(state.stars || {}).reduce((a, b) => a + b, 0);
}

/** Sahnedeki boyut: 0★ %70, her yıldız +%6, 5★ tam boy; eski kayıttan gelen yetişkinler hep tam boy. */
export function breedScale(state, breed) {
  if ((state.legacyAdult || []).includes(breed)) return 1;
  return 0.7 + 0.06 * Math.min(MAX_STARS, state.stars?.[breed] || 0);
}

/** Şu anki sepet fiyatı: üretime bağlı (coşkusuz) × büyüme^(bu turdaki ücretli açılış). */
export function basketPrice(state) {
  const base = Math.max(PRICE_FLOOR, PRICE_SECONDS * productionPerSec(state, { frenzy: false }));
  return base * PRICE_GROWTH ** (state.basket?.paid || 0) * (1 - basketDiscount(state));
}

/**
 * Bir sepet çeker; state'i DEĞİŞTİRMEZ (sonucu applyRoll işler).
 * rng() [0,1) döndürür. Önce nadirlik ağırlıkla, sonra o nadirlikteki cinsler arasından eşit olasılıkla seçilir.
 */
export function rollBasket(state, rng) {
  const pool = basketPool(state);
  const unowned = pool.filter((id) => !state.breeds.includes(id));
  // garanti: sayaç doluysa ve yeni cins varsa yalnızca sahip olunmayanlar aday
  const candidates = (state.basket?.pity || 0) >= pityAt(state) && unowned.length > 0 ? unowned : pool;
  const weights = normalizedWeights(candidates);
  const present = RARITIES.filter((r) => weights[r] > 0);
  let pick = rng();
  let rarity = present[present.length - 1]; // kayan nokta payı için son nadirlik
  for (const r of present) {
    if (pick < weights[r]) { rarity = r; break; }
    pick -= weights[r];
  }
  const ofRarity = candidates.filter((id) => BREED_BY_ID[id].rarity === rarity);
  const breed = ofRarity[Math.min(ofRarity.length - 1, Math.floor(rng() * ofRarity.length))];
  const owned = state.breeds.includes(breed);
  const cur = state.stars?.[breed] || 0;
  return {
    breed,
    rarity,
    isNew: !owned,
    stars: owned ? Math.min(MAX_STARS, cur + 1) : 0,
    refund: owned && cur >= MAX_STARS ? basketPrice(state) : 0,
  };
}

/** Çekiliş sonucunu state'e işler (cins, yıldız, garanti sayacı, sayaç, iade). Ödemeyi openBasket yapar. */
export function applyRoll(state, roll) {
  state.stars ||= {};
  state.basket ||= { paid: 0, free: 0, pity: 0 };
  if (roll.isNew) state.breeds.push(roll.breed);
  state.stars[roll.breed] = roll.stars;
  state.basket.pity = roll.isNew ? 0 : state.basket.pity + 1;
  state.stats.baskets = (state.stats.baskets || 0) + 1;
  if (roll.refund > 0) state.purrs += roll.refund; // kazanç sayılmaz: yalnızca ödenen geri gelir
}

export function grantFreeBaskets(state, n) {
  state.basket ||= { paid: 0, free: 0, pity: 0 };
  state.basket.free += n;
}

/**
 * Sepet açar: 'paid' (mırlamayla) ya da 'free'. Yetmiyorsa null ve state değişmez.
 * Fiyat çekilişten ÖNCE hesaplanır; 5★ iadesi ödenen tutar kadardır.
 */
export function openBasket(state, kind, rng) {
  if (kind !== 'paid' && kind !== 'free') return null;
  state.basket ||= { paid: 0, free: 0, pity: 0 };
  const price = basketPrice(state);
  if (kind === 'paid' && !(state.purrs >= price)) return null;
  if (kind === 'free' && !(state.basket.free > 0)) return null;
  const roll = rollBasket(state, rng);
  if (kind === 'paid') {
    state.purrs = Math.max(0, state.purrs - price);
    state.basket.paid += 1;
  } else {
    state.basket.free -= 1;
  }
  applyRoll(state, roll);
  state.names ||= {};
  if (roll.isNew) state.names[roll.breed] ||= pickName(state, rng);
  roll.name = state.names[roll.breed] || '';
  return roll;
}

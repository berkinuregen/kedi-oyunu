/** Kedi ödülleri: her cinsin nadirliğe göre üretim bonusu ve (nadir ve üstü) bir özelliği. Sayılar yalnızca burada. */
import BREEDS from '../data/breeds.json';

/** Cins başına üretim bonusu (0★); her ★ bonusu STAR_STEP kadar büyütür (5★ = ×2). */
export const RARITY_BONUS = { yaygin: 0.03, nadir: 0.06, epik: 0.15, efsane: 0.35 };
export const STAR_STEP = 0.2;

/** Özellikler: cins → { tür, değer }. Değer metinlerde de kullanılır. */
export const PERKS = {
  siyam: { kind: 'tapMult', value: 2 },
  sfenks: { kind: 'passerbyMult', value: 3 },
  cikolata: { kind: 'basketDiscount', value: 0.15 },
  rusmavisi: { kind: 'pity', value: 7 }, // yeni cins garantisi bu sepette
  duman: { kind: 'frenzySec', value: 15 },
  lila: { kind: 'goldenPerFree', value: 3 },
  gece: { kind: 'offlineHours', value: 4 },
  bulut: { kind: 'frenzyMult', value: 7 },
  inci: { kind: 'venueDiscount', value: 0.20 },
  altin: { kind: 'goldenFreq', value: 2 },
  kraliyet: { kind: 'pawRate', value: 0.45 }, // pati bonusu ×1,5
};

const BREED_BY_ID = Object.fromEntries(BREEDS.map((b) => [b.id, b]));

/** Verilen yıldızda bir cinsin üretim bonusu (kesir). */
export function bonusFor(id, stars = 0) {
  const b = BREED_BY_ID[id];
  return b ? RARITY_BONUS[b.rarity] * (1 + STAR_STEP * Math.min(5, stars || 0)) : 0;
}

/** Bir cinsin şu anki üretim bonusu (kesir); sahip değilse 0. `owned: false` ile kilitli kart için 0★ değeri. */
export function breedBonus(state, id, { owned = true } = {}) {
  if (!owned) return bonusFor(id, 0);
  return state.breeds?.includes(id) ? bonusFor(id, state.stars?.[id]) : 0;
}

/** Bütün cinslerin üretim çarpanı: 1 + Σ bonus. */
export function breedProdMult(state) {
  return 1 + (state.breeds || []).reduce((sum, id) => sum + breedBonus(state, id), 0);
}

/** Bu cinse sahip olunduğunda özelliğin değeri; yoksa undefined. */
function perk(state, id) {
  return state.breeds?.includes(id) ? PERKS[id].value : undefined;
}

export const tapMult = (s) => perk(s, 'siyam') ?? 1;
export const passerbyMult = (s) => perk(s, 'sfenks') ?? 1;
export const basketDiscount = (s) => perk(s, 'cikolata') ?? 0;
/** rollBasket'in karşılaştırdığı garanti sayacı (sepet sırası − 1). */
export const pityAt = (s) => (perk(s, 'rusmavisi') ?? 10) - 1;
export const frenzyMs = (s) => (30 + (perk(s, 'duman') ?? 0)) * 1000;
export const goldenPerFree = (s) => perk(s, 'lila') ?? 5;
export const offlineCapSec = (s) => (8 + (perk(s, 'gece') ?? 0)) * 3600;
export const frenzyMult = (s) => perk(s, 'bulut') ?? 5;
export const venueDiscount = (s) => perk(s, 'inci') ?? 0;
/** Altın kedi arası bununla çarpılır. */
export const goldenGapMult = (s) => 1 / (perk(s, 'altin') ?? 1);
// Altın pati çarpanı 1 + oran × √pati (2026-12-18): doğrusal +%10/pati 30. günde üretimi 5e21'e
// taşıyıp içeriği bir haftada bitiriyordu; karekök patiyi değerli tutar ama kaçmaz.
export const pawRate = (s) => perk(s, 'kraliyet') ?? 0.3;
export const pawMult = (s, paws = s.paws || 0) => 1 + pawRate(s) * Math.sqrt(Math.max(0, paws));

/** Kök eşyalar: her mekânın kendi 3 eşyası. baseCost: ilk fiyat, pps: adet başına saniyelik mırlama. */
const ROOT_ITEMS = [
  { id: 'bowl', baseCost: 15, pps: 0.1, venue: 'sokak' },
  { id: 'box', baseCost: 100, pps: 1, venue: 'sokak' },
  { id: 'yarn', baseCost: 1100, pps: 8, venue: 'sokak' },
  { id: 'cushion', baseCost: 12000, pps: 47, venue: 'bahce' },
  { id: 'scratcher', baseCost: 130000, pps: 260, venue: 'bahce' },
  { id: 'cathouse', baseCost: 1.4e6, pps: 1400, venue: 'bahce' },
  { id: 'cattree', baseCost: 2e7, pps: 7800, venue: 'kafe' },
  { id: 'counter', baseCost: 3.3e8, pps: 44000, venue: 'kafe' },
  { id: 'espresso', baseCost: 5.1e9, pps: 2.6e5, venue: 'kafe' },
  { id: 'hammock', baseCost: 7.5e10, pps: 1.6e6, venue: 'cati' },
  { id: 'tunnel', baseCost: 1.1e12, pps: 1e7, venue: 'cati' },
  { id: 'telescope', baseCost: 1.6e13, pps: 6.5e7, venue: 'cati' },
  { id: 'suite', baseCost: 2.4e14, pps: 4.2e8, venue: 'otel' },
  { id: 'spa', baseCost: 3.6e15, pps: 2.8e9, venue: 'otel' },
  { id: 'fountain', baseCost: 5.5e16, pps: 1.9e10, venue: 'otel' },
];

export const VENUES = ['sokak', 'bahce', 'kafe', 'cati', 'otel'];

/**
 * Yenilenmiş eşyanın verimi (üretim/fiyat), kök eşyanın verimi ile mekânın en ucuz kendi eşyasının
 * verimi arasında geometrik karışımdır: kök^RENEW_BLEND × mekân^(1−RENEW_BLEND), sonra × RENEW_EFF.
 * Denge testleriyle ayarlandı (2026-12-15): taşınmadan 2 dk sonra üretim ≥ %50, otel 100–250 saat.
 */
export const RENEW_BLEND = 0.55;
export const RENEW_EFF = 0.95;

const round = (x, digits) => Number(x.toPrecision(digits));

/**
 * Mekân v'de, kökleri önceki mekânlarda olan her eşyanın o mekâna özgü sürümü (`<kök>_<mekân>`).
 * Fiyatlar önceki mekânın en ucuz kendi eşyası ile bu mekânınki arasında geometrik olarak dizilir,
 * köken sırası korunur; üretim RENEW_BLEND / RENEW_EFF kuralıyla hesaplanır.
 */
function renewedItems() {
  const out = [];
  const cheapestOwn = (v) => ROOT_ITEMS.filter((i) => i.venue === v).reduce((a, b) => (b.baseCost < a.baseCost ? b : a));
  for (let v = 1; v < VENUES.length; v++) {
    const venue = VENUES[v];
    const prev = cheapestOwn(VENUES[v - 1]).baseCost;
    const first = cheapestOwn(venue);
    const roots = ROOT_ITEMS.filter((i) => VENUES.indexOf(i.venue) < v);
    const n = roots.length;
    roots.forEach((root, k) => {
      const baseCost = round(prev * (first.baseCost / prev) ** ((k + 1) / (n + 1)), 2);
      const eff = (root.pps / root.baseCost) ** RENEW_BLEND * (first.pps / first.baseCost) ** (1 - RENEW_BLEND);
      const pps = round(baseCost * eff * RENEW_EFF, 3);
      out.push({ id: `${root.id}_${venue}`, baseCost, pps, venue, base: root.id });
    });
  }
  return out;
}

/** Oyundaki bütün eşyalar: 15 kök + 30 yenilenmiş. `base`: eşyanın kökü (kök eşyada kendisi). */
export const ITEMS = [...ROOT_ITEMS.map((i) => ({ ...i, base: i.id })), ...renewedItems()];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/** Mekânda satılan eşyalar, ucuzdan pahalıya. */
export function itemsOfVenue(venue) {
  return ITEMS.filter((i) => i.venue === venue).sort((a, b) => a.baseCost - b.baseCost);
}

/** Eşyanın kademe görselinin yolu (BASE_URL'siz; çağıran önekler). Kademe 0..4 aralığına sıkıştırılır. */
export function itemArt(id, tier = 0) {
  const k = Math.min(4, Math.max(0, Math.floor(tier) || 0));
  return k === 0 ? `items/${id}.png` : `items/${id}-t${k}.png`;
}

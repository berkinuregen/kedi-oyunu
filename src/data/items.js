/** Oyundaki eşyalar. baseCost: ilk fiyat, pps: adet başına saniyelik mırlama. */
export const ITEMS = [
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

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/** Eşyanın kademe görselinin yolu (BASE_URL'siz; çağıran önekler). Kademe 0..4 aralığına sıkıştırılır. */
export function itemArt(id, tier = 0) {
  const k = Math.min(4, Math.max(0, Math.floor(tier) || 0));
  return k === 0 ? `items/${id}.png` : `items/${id}-t${k}.png`;
}

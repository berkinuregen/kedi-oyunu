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
];

export const VENUES = ['sokak', 'bahce', 'kafe'];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

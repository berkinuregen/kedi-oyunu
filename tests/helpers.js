import { ITEMS } from '../src/data/items.js';

/** Testler için elle kurulmuş oyun durumu (Task 3'teki createState ile aynı şekil). */
export function makeState(over = {}) {
  return {
    version: 3, purrs: 0, totalEarned: 0, lifetimeEarned: 0, paws: 0, bonusPaws: 0,
    items: Object.fromEntries(ITEMS.map((i) => [i.id, 0])),
    tapLevel: 0, venue: 'sokak', breeds: ['sarman'], kittens: [], grownCats: 0, lastSeen: 0,
    settings: { sound: true, lang: null },
    upgrades: {}, achievements: [],
    stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0, baskets: 0 },
    stars: {}, basket: { paid: 0, free: 0, pity: 0 }, legacyAdult: [],
    daily: { lastDay: null, streak: 0 }, frenzyUntil: 0, placements: {},
    ...over,
  };
}

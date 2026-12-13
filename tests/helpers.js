/** Testler için elle kurulmuş oyun durumu (Task 3'teki createState ile aynı şekil). */
export function makeState(over = {}) {
  return {
    version: 2, purrs: 0, totalEarned: 0, lifetimeEarned: 0, paws: 0,
    items: { bowl: 0, box: 0, yarn: 0, cushion: 0, scratcher: 0, cathouse: 0, cattree: 0, counter: 0 },
    tapLevel: 0, venue: 'sokak', breeds: ['sarman'], kittens: [], grownCats: 0, lastSeen: 0,
    settings: { sound: true, lang: null },
    upgrades: {}, achievements: [],
    stats: { taps: 0, passerby: 0, golden: 0, kittensBorn: 0, adoptions: 0 },
    daily: { lastDay: null, streak: 0 }, frenzyUntil: 0,
    ...over,
  };
}

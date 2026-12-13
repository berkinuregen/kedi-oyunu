/** Testler için elle kurulmuş oyun durumu (Task 3'teki createState ile aynı şekil). */
export function makeState(over = {}) {
  return {
    version: 1, purrs: 0, totalEarned: 0,
    items: { bowl: 0, box: 0, yarn: 0, cushion: 0, scratcher: 0, cathouse: 0, cattree: 0, counter: 0 },
    tapLevel: 0, venue: 'sokak', breeds: ['sarman'], kittens: [], grownCats: 0, lastSeen: 0,
    settings: { sound: true, lang: null },
    ...over,
  };
}

import { VENUES, itemsOfVenue } from '../data/items.js';
import BREEDS from '../data/breeds.json';

const BREED_RARITY = Object.fromEntries(BREEDS.map((b) => [b.id, b.rarity]));
const maxOwned = (s) => Math.max(0, ...Object.values(s.items));
const upgradeCount = (s) => Object.values(s.upgrades || {}).reduce((a, b) => a + b, 0);
const venueAtLeast = (s, v) => VENUES.indexOf(s.venue) >= VENUES.indexOf(v);

/** Başarımlar: her biri kısa bir hedef; kazanılınca kalıcı +%2 üretim (economy.globalMultiplier). */
export const ACHIEVEMENTS = [
  { id: 'taps100', test: (s) => s.stats.taps >= 100 },
  { id: 'taps1000', test: (s) => s.stats.taps >= 1000 },
  { id: 'taps10000', test: (s) => s.stats.taps >= 10000 },
  // eşyalar taşınınca yenilendiği için: Kedi Otelinin 15 eşyasının hepsinden en az bir tane
  { id: 'allItems', test: (s) => s.venue === 'otel' && itemsOfVenue('otel').every((i) => (s.items[i.id] || 0) >= 1) },
  { id: 'own50', test: (s) => maxOwned(s) >= 50 },
  { id: 'own100', test: (s) => maxOwned(s) >= 100 },
  { id: 'venueBahce', test: (s) => venueAtLeast(s, 'bahce') },
  { id: 'venueKafe', test: (s) => venueAtLeast(s, 'kafe') },
  { id: 'venueCati', test: (s) => venueAtLeast(s, 'cati') },
  { id: 'venueOtel', test: (s) => venueAtLeast(s, 'otel') },
  { id: 'kitten1', test: (s) => s.stats.kittensBorn >= 1 },
  { id: 'grown5', test: (s) => s.grownCats >= 5 },
  { id: 'grown25', test: (s) => s.grownCats >= 25 },
  { id: 'adopt1', test: (s) => s.stats.adoptions >= 1 },
  { id: 'paws10', test: (s) => s.paws >= 10 },
  { id: 'paws100', test: (s) => s.paws >= 100 },
  { id: 'passerby10', test: (s) => s.stats.passerby >= 10 },
  { id: 'golden10', test: (s) => s.stats.golden >= 10 },
  { id: 'streak7', test: (s) => s.daily.streak >= 7 },
  { id: 'breeds5', test: (s) => s.breeds.length >= 5 },
  { id: 'breedsAll', test: (s) => s.breeds.length >= BREEDS.length },
  { id: 'upgrade1', test: (s) => upgradeCount(s) >= 1 },
  { id: 'upgrades10', test: (s) => upgradeCount(s) >= 10 },
  { id: 'tapLevel10', test: (s) => s.tapLevel >= 10 },
  { id: 'legend1', test: (s) => s.breeds.some((b) => BREED_RARITY[b] === 'efsane') },
  { id: 'baskets10', test: (s) => (s.stats.baskets || 0) >= 10 },
];

export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));

/** Yeni kazanılan başarımları state'e ekler ve kimliklerini döndürür (aynı başarım iki kez verilmez). */
export function checkAchievements(state) {
  const won = [];
  for (const a of ACHIEVEMENTS) {
    if (state.achievements.includes(a.id) || !a.test(state)) continue;
    state.achievements.push(a.id);
    won.push(a.id);
  }
  return won;
}

/** Kedileri Sahiplendir (prestij): altın pati hesabı ve sıfırlama. */
import { ITEMS } from '../data/items.js';

const PAW_BASE = 1e9; // 1 altın pati için gereken ömür boyu kazanç

/** Ömür boyu kazançtan toplam altın pati: küp kök, yani kazanç 8 katına çıkınca pati 2 katına çıkar. */
export function pawsTotal(lifetimeEarned) {
  if (!(lifetimeEarned > 0)) return 0;
  const v = Math.floor(Math.cbrt(Math.min(lifetimeEarned, Number.MAX_VALUE) / PAW_BASE));
  return Number.isFinite(v) ? v : 0;
}

export function pawsAvailable(state) {
  // hediye patiler (bonusPaws) kazanılan toplamdan düşülmez
  const earnedSpent = Math.max(0, (state.paws || 0) - (state.bonusPaws || 0));
  return Math.max(0, pawsTotal(state.lifetimeEarned) - earnedSpent);
}

/** Bir sonraki pati için ulaşılması gereken ömür boyu kazanç. */
export function nextPawAt(state) {
  return (pawsTotal(state.lifetimeEarned) + 1) ** 3 * PAW_BASE;
}

/** Sahiplendirir: alınan pati sayısını döndürür; 0 ise durum değişmez. */
export function adopt(state, now) {
  const n = pawsAvailable(state);
  if (n <= 0) return 0;
  state.paws += n;
  state.purrs = 0;
  state.totalEarned = 0;
  state.items = Object.fromEntries(ITEMS.map((i) => [i.id, 0]));
  state.upgrades = {};
  state.tapLevel = 0;
  state.venue = 'sokak';
  state.kittens = [];
  if (state.dungeon) state.dungeon.run = null; // açık zindan koşusunun ganimeti yeni oyuna taşınmaz
  state.stats.adoptions += 1;
  // sepet: ücretli açılış sayacı sıfırlanır, havuz sokağa döner; cinsler, yıldızlar, pity ve bedava sepetler kalır
  if (state.basket) state.basket.paid = 0;
  state.lastSeen = now;
  return n;
}

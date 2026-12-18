import { productionPerSec, colonyMultiplier } from './economy.js';
import { passerbyMult } from './perks.js';

export { colonyMultiplier };
export const KITTEN_EVERY = 10; // bir eşyanın her 10. alımında bir yavru
export const MAX_KITTENS = 3; // aynı anda büyüyen en fazla yavru
export const GROW_MS = 60 * 60 * 1000; // 1 saatte büyür (oyun kapalıyken de)
const PASSERBY_SECONDS = 60;
const PASSERBY_MIN = 25;

export function shouldBirth(owned) {
  return owned > 0 && owned % KITTEN_EVERY === 0;
}

/** Yeni yavru ekler; yer yoksa null. */
export function birthKitten(state, breed, now, name) {
  if (state.kittens.length >= MAX_KITTENS) return null;
  const kitten = name ? { breed, born: now, name } : { breed, born: now };
  state.kittens.push(kitten);
  return kitten;
}

export function kittenProgress(kitten, now) {
  return Math.min(1, Math.max(0, (now - kitten.born) / GROW_MS));
}

/** Büyümüş yavruları koloniye katar ve döndürür. */
export function growKittens(state, now) {
  const grown = state.kittens.filter((k) => kittenProgress(k, now) >= 1);
  if (!grown.length) return [];
  state.kittens = state.kittens.filter((k) => !grown.includes(k));
  state.grownCats += grown.length;
  return grown;
}

/** Poşetli yoldan geçene dokununca: 60 saniyelik üretim, en az 25. */
export function passerbyBonus(state) {
  return Math.max(PASSERBY_MIN, productionPerSec(state, { frenzy: false }) * PASSERBY_SECONDS) * passerbyMult(state);
}

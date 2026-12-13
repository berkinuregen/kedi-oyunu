export const SCENE_W = 112;
export const SCENE_H = 110;
export const MAX_VISIBLE_CATS = 6;

/** Sahnede görünecek kediler: en son açılan 6 cins. */
export function visibleCats(state) {
  return state.breeds.slice(-MAX_VISIBLE_CATS);
}

/** Sahneyi verilen alana sığdıran en büyük tam sayı büyütme (en az 1). */
export function computeScale(cssWidth, cssHeight) {
  return Math.max(1, Math.floor(Math.min(cssWidth / SCENE_W, cssHeight / SCENE_H)));
}

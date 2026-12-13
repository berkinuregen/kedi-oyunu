// Sahne dikey ve ekrandan uzun çizilir; kedilerin dolaştığı alan görünür bölgenin ortasına kaydırılır.
export const SCENE_W = 112;
export const SCENE_H = 320;
export const MAX_VISIBLE_CATS = 6;

/** Sahnede görünecek kediler: en son açılan 6 cins. */
export function visibleCats(state) {
  return state.breeds.slice(-MAX_VISIBLE_CATS);
}

/** Ekranı boşluk bırakmadan dolduran büyütme (taşan kısım kırpılır). */
export function coverScale(cssWidth, cssHeight) {
  return Math.max(cssWidth / SCENE_W, cssHeight / SCENE_H);
}

/**
 * Sahnenin kaç CSS pikseli yukarı kaydırılacağı: focusY (kedilerin alanı) görünür bölgenin
 * [top, bottom] ortasına gelir; sahnenin üstünde ya da altında boşluk kalmayacak şekilde sınırlanır.
 */
export function sceneOffset({ scale, focusY, top, bottom, sceneH = SCENE_H, screenH }) {
  const wanted = focusY * scale - (top + bottom) / 2;
  const max = Math.max(0, sceneH * scale - screenH);
  return Math.min(max, Math.max(0, wanted));
}

/** Yürüme alanında rastgele bir nokta. */
export function randomPoint(zone, rnd = Math.random) {
  return {
    x: zone.minX + rnd() * (zone.maxX - zone.minX),
    y: zone.minY + rnd() * (zone.maxY - zone.minY),
  };
}

/** Kediyi hedefe doğru speed (px/sn) hızla yürütür; vardıysa true. dir: 1 sağa, -1 sola. */
export function stepToward(cat, target, speed, dt) {
  const dx = target.x - cat.x;
  const dy = target.y - cat.y;
  const dist = Math.hypot(dx, dy);
  if (Math.abs(dx) > 0.01) cat.dir = dx > 0 ? 1 : -1;
  const step = speed * dt;
  if (dist <= step) { cat.x = target.x; cat.y = target.y; return true; }
  cat.x += (dx / dist) * step;
  cat.y += (dy / dist) * step;
  return false;
}

const JUMP_HEIGHT = 10; // sahne pikseli

/** Duvardan zemine atlayış yayında t (0–1) anındaki konum. */
export function jumpPoint(from, to, t) {
  const k = Math.min(1, Math.max(0, t));
  if (k === 0) return { ...from };
  if (k === 1) return { ...to };
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k * k - JUMP_HEIGHT * 4 * k * (1 - k),
  };
}

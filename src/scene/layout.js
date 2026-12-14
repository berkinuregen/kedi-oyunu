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
export function sceneOffset({ scale, focusY, top, bottom, sceneH = SCENE_H, screenH, showY, keepY }) {
  let wanted = focusY * scale - (top + bottom) / 2;
  // yol (showY) görünmüyorsa sahneyi biraz daha yukarı kaydır; ama kedilerin alanının üstü (keepY) kesilmesin
  if (showY !== undefined) wanted = Math.max(wanted, showY * scale - bottom);
  if (keepY !== undefined) wanted = Math.min(wanted, keepY * scale - top);
  const max = Math.max(0, sceneH * scale - screenH);
  return Math.min(max, Math.max(0, wanted));
}

/** Kedilerin zıplayıp oturabileceği eşya tepeleri (eşyanın tabanına göre). */
export const PERCHES = {
  scratcher: [{ dx: 0, dy: -33 }],
  cattree: [{ dx: 0, dy: -47 }, { dx: -2, dy: -27 }],
  // mekân eşyaları (tools/test_build_assets.py SEATS ile aynı yüzeyler)
  scratcher_kafe: [{ dx: 0, dy: -33 }],
  cathouse_kafe: [{ dx: 0, dy: -33 }],
  scratcher_cati: [{ dx: 0, dy: -31 }],
  cattree_cati: [{ dx: 0, dy: -47 }, { dx: 0, dy: -27 }],
  scratcher_otel: [{ dx: 0, dy: -33 }],
  cattree_otel: [{ dx: 0, dy: -47 }, { dx: -2, dy: -27 }],
};

export function perchPoints(layout, items) {
  const out = [];
  for (const [item, spots] of Object.entries(PERCHES)) {
    const slot = layout.itemSlots[item];
    if (!slot || (items[item] || 0) < 1) continue;
    for (const s of spots) out.push({ item, x: slot.x + s.dx, y: slot.y + s.dy });
  }
  return out;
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
export function jumpPoint(from, to, t, lift = 1) {
  const k = Math.min(1, Math.max(0, t));
  if (k === 0) return { ...from };
  if (k === 1) return { ...to };
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k * k - JUMP_HEIGHT * lift * 4 * k * (1 - k),
  };
}

/** Yavrunun annesini izleme hızı (px/sn): uzaktayken hızlı, yaklaştıkça yavaş; 2 px'ten yakında durur. */
export function followSpeed(dist) {
  if (dist < 2) return 0;
  return Math.min(18, dist * 1.5);
}

const MIN_HIT = 10; // küçük eşyalar da parmakla tutulabilsin (sahne pikseli)

/**
 * Dokunulan eşya: kutular `{id, x0, y0, x1, y1, y}` (y: taban). Küçük kutu en az 10×10 olur
 * (yatayda ortadan, dikeyde tabandan yukarı genişler). Üst üste binen eşyalarda öndeki (tabanı en aşağıda) seçilir.
 */
export function itemAt(boxes, x, y) {
  let best = null;
  for (const b of boxes) {
    const cx = (b.x0 + b.x1) / 2;
    const hw = Math.max(MIN_HIT, b.x1 - b.x0) / 2;
    const top = Math.min(b.y0, b.y1 - MIN_HIT);
    if (x < cx - hw || x > cx + hw || y < top || y > b.y1) continue;
    if (!best || b.y > best.y) best = b;
  }
  return best ? best.id : null;
}

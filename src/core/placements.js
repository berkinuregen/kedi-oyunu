/** Eşya yerleşimi: oyuncunun sürükleyip bıraktığı konumlar (mekân başına), varsayılan yerleşimin üstüne yazılır. */
import VENUE_LAYOUT from '../data/venues.json';

const SCENE_W = 112;

/** Eşyanın tabanını mekânın zemin bandına (duvar ile yol arası) sıkıştırır (w: eşya görselinin genişliği). */
export function floorClamp(venue, w, pos) {
  const { floor } = VENUE_LAYOUT[venue]; // duvarın bittiği satır → yolun başladığı satır
  const half = Math.ceil(w / 2);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
  return { x: clamp(pos.x, half, SCENE_W - half), y: clamp(pos.y, floor.minY, floor.maxY) };
}

/** Mekânın etkin eşya konumları: varsayılan + kaydedilmiş. */
export function itemSlots(state, venue) {
  return { ...VENUE_LAYOUT[venue].itemSlots, ...(state.placements?.[venue] || {}) };
}

/** Eşyayı sıkıştırıp kaydeder; kaydedilen konumu döndürür. */
export function placeItem(state, venue, itemId, pos, w) {
  if (!Object.hasOwn(VENUE_LAYOUT[venue].itemSlots, itemId)) return null;
  const p = floorClamp(venue, w, pos);
  ((state.placements ||= {})[venue] ||= {})[itemId] = p;
  return p;
}

export function resetPlacements(state, venue) {
  if (state.placements) delete state.placements[venue];
}

/** Kayıttan okunan yerleşimi doğrular: bilinmeyen mekân/eşya ve sayı olmayan konumlar atılır. */
export function cleanPlacements(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [venue, items] of Object.entries(raw)) {
    const slots = Object.hasOwn(VENUE_LAYOUT, venue) ? VENUE_LAYOUT[venue].itemSlots : null;
    if (!slots || !items || typeof items !== 'object' || Array.isArray(items)) continue;
    for (const [id, p] of Object.entries(items)) {
      if (!Object.hasOwn(slots, id) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      (out[venue] ||= {})[id] = floorClamp(venue, 0, p); // elle bozulmuş kayıt: sahnenin dışına düşmesin
    }
  }
  return out;
}

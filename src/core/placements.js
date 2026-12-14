/** Eşya yerleşimi: oyuncunun sürükleyip bıraktığı konumlar (mekân başına), varsayılan yerleşimin üstüne yazılır. */
import VENUE_LAYOUT from '../data/venues.json';

const SCENE_W = 112;

/** Eşyanın tabanını mekânın zemin bandına sıkıştırır (w: eşya görselinin genişliği). */
export function floorClamp(venue, w, pos) {
  const { zone } = VENUE_LAYOUT[venue];
  const half = Math.ceil(w / 2);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
  return { x: clamp(pos.x, half, SCENE_W - half), y: clamp(pos.y, zone.minY - 10, zone.maxY + 6) };
}

/** Mekânın etkin eşya konumları: varsayılan + kaydedilmiş. */
export function itemSlots(state, venue) {
  return { ...VENUE_LAYOUT[venue].itemSlots, ...(state.placements?.[venue] || {}) };
}

/** Eşyayı sıkıştırıp kaydeder; kaydedilen konumu döndürür. */
export function placeItem(state, venue, itemId, pos, w) {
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
    const slots = VENUE_LAYOUT[venue]?.itemSlots;
    if (!slots || !items || typeof items !== 'object' || Array.isArray(items)) continue;
    for (const [id, p] of Object.entries(items)) {
      if (!(id in slots) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      (out[venue] ||= {})[id] = { x: Math.round(p.x), y: Math.round(p.y) };
    }
  }
  return out;
}

import { itemArt } from '../data/items.js';

export const CAT_ANIMS = ['idle', 'sit', 'lick', 'lay', 'sleep', 'stretch', 'meow', 'walk', 'eat'];

const base = () => `${import.meta.env.BASE_URL}assets/`;
// derleme sürümü (vite.config.js): görseller değişince eski kopya önbellekten gelmesin
const VER = typeof __ASSET_VER__ === 'string' ? __ASSET_VER__ : '';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`görsel yüklenemedi: ${src}`));
    img.src = VER ? `${src}?v=${VER}` : src;
  });
}

/** Bütün sahne görsellerini yükler. */
export async function loadAssets(breeds, itemIds, venueIds, peopleIds = [], dogIds = []) {
  const manifest = await (await fetch(`${base()}cats/manifest.json`)).json();
  const cats = {};
  await Promise.all(breeds.flatMap((b) => CAT_ANIMS.map(async (a) => {
    (cats[b.id] ??= {})[a] = await loadImage(`${base()}cats/${b.id}/${a}.png`);
  })));
  // her eşya için 5 kademe görseli; kademe görseli yüklenemezse kademe 0'a düşer (tek uyarı)
  let warned = false;
  const items = Object.fromEntries(await Promise.all(itemIds.map(async (id) => {
    const img0 = await loadImage(`${base()}${itemArt(id, 0)}`);
    const tiers = await Promise.all([1, 2, 3, 4].map((k) => loadImage(`${base()}${itemArt(id, k)}`).catch(() => {
      if (!warned) { warned = true; console.warn(`eşya kademe görseli yüklenemedi, kademe 0 kullanılıyor: ${id}`); }
      return img0;
    })));
    return [id, [img0, ...tiers]];
  })));
  const venues = Object.fromEntries(await Promise.all(venueIds.map(async (id) => [id, await loadImage(`${base()}venues/${id}.png`)])));
  const people = Object.fromEntries(await Promise.all(peopleIds.map(async (id) => [id, await loadImage(`${base()}people/${id}.png`)])));
  const dogs = Object.fromEntries(await Promise.all(dogIds.map(async (id) => [id, await loadImage(`${base()}dogs/${id}.png`)])));
  return { manifest, cats, items, venues, people, dogs };
}

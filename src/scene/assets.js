export const CAT_ANIMS = ['idle', 'sit', 'lick', 'lay', 'sleep', 'stretch', 'meow', 'walk', 'eat'];

const base = () => `${import.meta.env.BASE_URL}assets/`;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`görsel yüklenemedi: ${src}`));
    img.src = src;
  });
}

/** Bütün sahne görsellerini yükler. */
export async function loadAssets(breeds, itemIds, venueIds, peopleIds = [], dogIds = []) {
  const manifest = await (await fetch(`${base()}cats/manifest.json`)).json();
  const cats = {};
  await Promise.all(breeds.flatMap((b) => CAT_ANIMS.map(async (a) => {
    (cats[b.id] ??= {})[a] = await loadImage(`${base()}cats/${b.id}/${a}.png`);
  })));
  const items = Object.fromEntries(await Promise.all(itemIds.map(async (id) => [id, await loadImage(`${base()}items/${id}.png`)])));
  const venues = Object.fromEntries(await Promise.all(venueIds.map(async (id) => [id, await loadImage(`${base()}venues/${id}.png`)])));
  const people = Object.fromEntries(await Promise.all(peopleIds.map(async (id) => [id, await loadImage(`${base()}people/${id}.png`)])));
  const dogs = Object.fromEntries(await Promise.all(dogIds.map(async (id) => [id, await loadImage(`${base()}dogs/${id}.png`)])));
  return { manifest, cats, items, venues, people, dogs };
}

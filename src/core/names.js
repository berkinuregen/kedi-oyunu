// Kedi isimleri: her yeni cins ve her yavru havuzdan rastgele, mümkünse kullanılmamış bir isim alır.
export const NAMES = [
  'Melocat', 'Pırrrık', 'Eksen', 'Kirve',
  'Pamuk', 'Boncuk', 'Tarçın', 'Fındık', 'Zeytin', 'Minnoş', 'Paşa', 'Lokum', 'Şeker', 'Karamel', 'Mırmır', 'Badem',
  'Kömür', 'Limon', 'Biber', 'Cimcime', 'Pofuduk', 'Tontiş', 'Fıstık', 'Haydut', 'Mantı', 'Sütlaç', 'Kurabiye', 'Çakıl',
  'Patiş', 'Bıdık', 'Gofret', 'Mia', 'Leo', 'Luna', 'Simba', 'Milo', 'Oscar', 'Nala', 'Kiwi', 'Mochi',
];

function usedNames(state) {
  return new Set([...Object.values(state.names || {}), ...(state.kittens || []).map((k) => k.name).filter(Boolean)]);
}

/** Havuzdan rastgele isim; önce kullanılmamışlar, hepsi kullanıldıysa herhangi biri. */
export function pickName(state, rng = Math.random) {
  const used = usedNames(state);
  const free = NAMES.filter((n) => !used.has(n));
  const pool = free.length ? free : NAMES;
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
}

/** İsmi olmayan sahip olunan cinslere isim verir (eski kayıt, ilk oyun). */
export function ensureNames(state, rng = Math.random) {
  state.names ||= {};
  for (const b of state.breeds) if (!state.names[b]) state.names[b] = pickName(state, rng);
}

/** Cinsin ismi; yoksa boş metin (arayüz cins adına düşer). */
export const catName = (state, breed) => state.names?.[breed] || '';

# 02 – Idle oyun ekonomisi

**Ne yaptık?** Oyunun "para" kurallarını yazdık: `src/data/items.js` (eşya listesi) ve `src/core/economy.js` (hesaplar).

**Temel kurallar**
- **Üstel fiyat:** bir eşyanın fiyatı her alımda 1.15 katına çıkar (`taban × 1.15^adet`). Böylece aynı eşyayı sonsuza kadar almak verimsiz olur; oyuncu sıradaki pahalı eşyaya yönelir. 1.15 bu türün klasik değeri: ne çok yavaş ne çok hızlı.
- **Kilometre taşları:** bir eşyadan 25, 50, 100 adet olunca o eşyanın üretimi ikiye katlanır. Oyuncuya "biraz daha alayım" hedefi verir.
- **Sevgi eli:** dokunmayı güçlendirir. Dokunma ayrıca üretimin %5'ini de ekler; yoksa oyunun ilerisinde dokunmak anlamsızlaşırdı.

**Dengeyi tahminle değil simülasyonla kurduk.** `tests/balance.test.js`, saniyede 2 kez dokunan ve hep en verimli şeyi alan sanal bir oyuncuyu 0.1 saniyelik adımlarla oynatıyor. Sonuç: bahçe ~15. dakikada, kafe ~110. dakikada açılıyor (hedef: 8–20 dk ve 90–300 dk). Fiyatları değiştirirsen bu test sana dengenin bozulup bozulmadığını hemen söyler.

**Bir hata türünü baştan engelledik:** para tam bir alımlıkken butona art arda basılırsa yalnızca bir alım yapılır, bakiye asla eksiye düşmez (testi var).

**Kendin dene:** `src/data/items.js` içinde mama kabının fiyatını 15'ten 50'ye çıkar, `npm test` çalıştır, denge testinin ne dediğine bak, sonra geri al.

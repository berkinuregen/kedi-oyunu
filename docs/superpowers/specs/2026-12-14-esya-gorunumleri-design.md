# Eşya görünümleri — geliştirme kademesiyle güzelleşen eşyalar

## Niyet
Geliştirme almak şu an yalnızca bir sayıyı değiştiriyor ("çok çiğ kalıyor"). Oyuncu para harcadığında sahnede bir şeyin değiştiğini görmeli. Her eşya, geliştirme kademesi arttıkça gözle görülür biçimde güzelleşir.

## Hedefler
- Her eşyanın 5 görünümü var: kademe 0 (bugünkü çizim) + 4 geliştirme kademesi. Görünüm `state.upgrades[itemId]` (0–4) değerinden okunur.
- Her kademe bir öncekinden belirgin biçimde daha süslü (ör. Mama Kabı: sade mavi → mama tepeleşmiş → altın kenarlı → altın kap + balık → parlayan, taçlı).
- Geliştirme satın alınınca sahnede eşyanın üstünde parıltı patlaması + kısa zıplama ile yeni görünüme geçiş + "Mama Kabı ★2" bildirimi (TR+EN).
- Mağaza: eşya satırı ikonu ve geliştirme kartı ikonu güncel görünümü gösterir; geliştirme kartında "şimdiki → sonraki" görünüm yan yana.

## Hedef olmayanlar
- Ekonomi, fiyatlar, kademe eşikleri (10/25/50/100), kayıt şeması değişmez.
- Adet başına (her 10 eşyada) görünüm değişimi yok.
- Sahnede birden fazla kopya çizmek yok.

## Anti-hedefler
- Sahne karmaşası: yeni görünüm eşyanın yerinden taşıp kedileri/diğer eşyaları örtmemeli.
- Stil kopukluğu: yeni çizimler mevcut el çizimi piksel paletiyle aynı aileden olmalı; bulanık ölçekleme yok.

## Kısıtlar
- Çizimler `tools/build_assets.py` içinde Pillow ile, mevcut eşya fonksiyonlarının yanında üretilir; `npm run assets` testleri geçer.
- Dosyalar: `public/assets/items/{id}.png` (kademe 0, değişmez) + `public/assets/items/{id}-t1.png` … `-t4.png`.
- Ayak izi: alt kenar ve yatay merkez aynı; genişlik en fazla +4 px, yükseklik en fazla +4 px (taç, buhar, parıltı yukarı taşabilir). Kedilerin oturduğu eşyalarda (tırmalama tahtası, kedi ağacı) oturma yüzeyi yüksekliği değişmez (`PERCHES` dy değerleri geçerli kalır).
- Parıltı: mevcut CC0 Free Pixel Effects (`public/assets/fx/gold-sparkle.png`) veya sahnenin piksel parçacıkları.
- Eski kayıtlar: zaten geliştirme almış oyuncu yüklediğinde doğrudan doğru görünümü görür.

## Yaklaşımlar
1. **Geliştirme kademesine bağlı 5 görünüm (seçilen).** Satın alma anı = değişim anı; 60 yeni çizim.
2. Her 10 adette bir görünüm: daha sık değişim ama 150 çizim, birbirine çok benzer ve geliştirme almak yine görsel değişiklik getirmez.
3. Yalnızca efekt/çerçeve (çizim yok): ucuz ama eşya "güzelleşmez", isteği karşılamaz.

## Kullanıcının kararı
Yaklaşım 1 ve yukarıdaki tasarım ("senin önerinle devam edelim").

## Kurucuya kalan
Her eşyanın kademe temaları (tutarlı bir dil: 1 = dolgunluk/detay, 2 = renk/kenar zenginleşmesi, 3 = altın/özel süs, 4 = parıltı/taç gibi "efsane" dokunuş), animasyon süreleri, bildirim ikonunun seçimi.

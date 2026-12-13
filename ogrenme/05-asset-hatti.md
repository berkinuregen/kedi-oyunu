# 05 – Asset hattı: görseller nasıl üretiliyor?

**Tek komut:** `npm run assets` → `tools/build_assets.py` bütün görselleri üretir, `tools/test_build_assets.py` doğrular.

1. **Lisans önce.** Paketi kullanmadan önce `License.txt`'yi okuduk: CC0 → ticari kullanım serbest, isim vermek gerekmez. Yine de her kaynağı `assets/LISANSLAR.md`'ye yazdık. Mağaza incelemesinde ya da ileride bir anlaşmazlıkta "bu görsel nereden?" sorusunun cevabı hazır olur.
2. **Kaynak dosyalar ayrı:** paketin orijinali `assets-src/` içinde, hiç değiştirilmeden duruyor. Oyunun kullandığı her şey `public/assets/` altına **üretiliyor**. Bir şeyi değiştirmek istersen kaynağı ya da betiği değiştirip yeniden üretirsin; elle düzenlenmiş, nereden geldiği belirsiz dosya olmaz.
3. **Renk değiştirme:** `src/data/breeds.json` içindeki `recolor` ayarları her pikselin tonunu (hue), doygunluğunu (sat) ve parlaklığını (l) değiştirir. Göz gibi korunması gereken renkler `keep` ya da `eye` ile ayrılır. Bu yolla 6 kediden 13 cins çıktı.
4. **Yeme animasyonu:** bekleme karesindeki kafa bölgesi birkaç piksel aşağı kaydırılarak üretiliyor. Gerçek bir sanatçı dokunuşu istersen Piskel (piskelapp.com, ücretsiz) ile `public/assets/cats/<kedi>/eat.png`'yi açıp elle düzeltebilirsin. Ama betik yeniden çalışınca üzerine yazılır, o yüzden elle düzeltilenleri kaynak klasörüne almak gerekir.
5. **Mekânlar ve eşyalar** kodla çizilmiş pixel art; konumları `src/data/venues.json` içinde (alt-orta noktası).

**Neden derleme öncesi?** Telefonda her açılışta renk hesaplamak yerine hazır PNG yüklemek daha hızlı ve pil dostu.

# 05 – Asset hattı: görseller nasıl üretiliyor?

**Tek komut:** `npm run assets` → `tools/build_assets.py` bütün görselleri üretir, `tools/test_build_assets.py` doğrular.

1. **Lisans önce.** Paketi kullanmadan önce `License.txt`'yi okuduk: CC0 → ticari kullanım serbest, isim vermek gerekmez. Yine de her kaynağı `assets/LISANSLAR.md`'ye yazdık. Mağaza incelemesinde ya da ileride bir anlaşmazlıkta "bu görsel nereden?" sorusunun cevabı hazır olur.
2. **Kaynak dosyalar ayrı:** paketin orijinali `assets-src/` içinde, hiç değiştirilmeden duruyor. Oyunun kullandığı her şey `public/assets/` altına **üretiliyor**. Bir şeyi değiştirmek istersen kaynağı ya da betiği değiştirip yeniden üretirsin; elle düzenlenmiş, nereden geldiği belirsiz dosya olmaz.
3. **Renk değiştirme:** `src/data/breeds.json` içindeki `recolor` ayarları her pikselin tonunu (hue), doygunluğunu (sat) ve parlaklığını (l) değiştirir. Göz gibi korunması gereken renkler `keep` ya da `eye` ile ayrılır. Bu yolla 6 kediden 13 cins çıktı.
4. **Yeme animasyonu:** bekleme karesindeki kafa bölgesi birkaç piksel aşağı kaydırılarak üretiliyor. Gerçek bir sanatçı dokunuşu istersen Piskel (piskelapp.com, ücretsiz) ile `public/assets/cats/<kedi>/eat.png`'yi açıp elle düzeltebilirsin. Ama betik yeniden çalışınca üzerine yazılır, o yüzden elle düzeltilenleri kaynak klasörüne almak gerekir.
5. **Mekânlar ve eşyalar** kodla çizilmiş pixel art; konumları `src/data/venues.json` içinde (alt-orta noktası).

**Neden derleme öncesi?** Telefonda her açılışta renk hesaplamak yerine hazır PNG yüklemek daha hızlı ve pil dostu.

## Piksel sanat arayüz (Görev 9)

**9-dilim (9-slice) ve `border-image`.** Bir çerçeveyi her boyutta kullanmak için küçük bir resmi (bizde 8×8 piksel)
dokuz parçaya böleriz: 4 köşe, 4 kenar, 1 orta. Köşeler hiç uzamaz, kenarlar tek yönde uzar, orta her yöne uzar.
CSS bunu tek satırda yapar: `border-image: url(row.png) 3 fill / 6px stretch;` → "kenarlardan 3 piksel kes,
ortayı da boya (`fill`), çerçeveyi 6 css pikseli kalınlığında çiz". Böylece aynı PNG hem küçük düğmede hem
uzun satırda kullanılır. Düğmeye basınca başka bir PNG'ye (`btn-down.png`) geçiyoruz: yüz 1 piksel aşağıda,
alttaki "yan yüz" yok — düğme gerçekten içeri girmiş gibi görünür.

**Neden tam sayı katı?** Piksel çizimini 2×, 3× büyütünce her piksel 2×2, 3×3 kare olur, keskin kalır.
1.4× gibi kesirli büyütmede bazı pikseller 1, bazıları 2 ekran pikseline düşer; çizim titrek ve bulanık görünür.
Bu yüzden çerçeveler 3 piksel köşe × 2 = 6 css piksel, ikonlar 7 piksel × 2 = 14 css piksel; eşya resimleri de
kutuya sığan en büyük tam sayı katıyla büyütülüyor (`pixelFit`). `image-rendering: pixelated` tarayıcıya
"büyütürken yumuşatma, en yakın pikseli kopyala" der.

**Piksel yazı tipleri.** Piksel yazı tipi bir ızgara üzerine çizilir (Jersey 15'te harf yüksekliği 15 birimlik
ızgaraya oturur). Izgaranın katı olan boyutlarda (15, 30, 45 px) harfler tam keskindir; arada kalan boyutlar
yüksek çözünürlüklü telefonlarda yine okunur. Yazı tipini seçerken Türkçe harfleri (ı İ ş Ş ğ Ğ ü Ü ö Ö ç Ç)
tek tek çizip kontrol ettik ve rakamlara baktık: ilk aday Pixelify Sans'ta 5 ile S, B ile G birbirine çok
benziyordu — sayıların her şey olduğu bir oyunda bu kötü, o yüzden Jersey 15 seçildi. Yazı tipi dosyası
oyunla birlikte gelir (`public/fonts/`), internetten indirilmez; OFL lisansı dosyanın yanında durur.
Tek kalınlıklı bir yazı tipinde `font-weight: 700` yazınca tarayıcı harfi yapay olarak kalınlaştırır ve
pikselleri bulanıklaştırır; bunu `font-synthesis: none` ve `font-weight: 100 900` ile kapattık.

# 11 · Mekân eşyaları

## Ne yaptık
Yeni mekâna taşınınca önceki eşyalar kayboluyordu (sahnede çizilmiyor, birkaç mekân sonra da önemsizleşiyordu). Artık her mekânda önceki eşyaların o mekâna özgü sürümleri var: 15 eşyaya 30 yeni eşya eklendi. Taşınınca eski eşyalar sıfırlanıyor, harcanan mırlama geri veriliyor ve yeni sürümler 0'dan alınıyor.

## Neden böyle
- **Veri tablodan üretiliyor:** 30 eşyayı elle yazmak yerine `src/data/items.js` bunları bir döngüyle üretiyor (`<kök>_<mekân>`). Fiyatlar iki mekânın fiyat seviyesi arasında geometrik diziliyor. Böylece bir eşik değişse bile tablo kendiliğinden doğru kalıyor.
- **Geri ödeme kazanç değil:** Geri verilen mırlama `earn()` ile eklenmiyor. Öyle olsaydı tur kazancı (mekân eşikleri) ve ömür boyu kazanç (altın pati) şişerdi.
- **Kayıt göçü:** Kayıt sürümü 3'e çıktı. Eski kayıtta bahçe ve sonrasındaki oyuncunun eşyaları yüklemede bir kez yenileniyor. Bu aynı veriden her seferinde aynı sonucu verdiği için kayıt yazılmadan uygulama kapansa bile çift geri ödeme olmuyor.

## Denge nasıl ayarlandı
İlk kural, yenilenmiş eşyaların verimini mekânın kendi eşyasına bağlıyordu. Simülasyon (`tests/balance.test.js`) kafe ve çatıya taşınınca üretimin %10'a düştüğünü gösterdi. Kök eşyanın verimi ise oyunu fazla hızlandırdı (otel 48 saatte, hedef 100–250). Sonunda ikisinin karışımı seçildi: `RENEW_BLEND = 0.55`, `RENEW_EFF = 0.95`. Sonuç: kafe 141 dakikada, ilk sahiplendirme 12,7 saatte, otel 101 saatte açılıyor ve taşınmadan 2 dakika sonra üretim en az %52.

**Ders:** Bir kuralın sayılarını tahmin etmek yerine simülasyonu bir anahtarla (burada ortam değişkeni) birkaç değerde çalıştırıp tabloya bakmak, dengeyi dakikalar içinde buldurdu.

## Çizimler
Yeni eşyalar da kodla çiziliyor (`tools/build_assets.py`, "mekân eşyaları" bölümü). Mekânın havasına göre malzeme ve renkler: bahçe toprak/ahşap, kafe porselen/kahve, çatı bakır/sac, otel gümüş/kadife/altın. 150 görseli elle çizmemek için geliştirme görünümleri ortak katmanlarla üretiliyor: ışık, mekân renginde kenar, altın taban, taç. Varlık testi artık aynı yere iki eşya konmasını da yakalıyor.

## Bir dahaki sefere
- Sahnede çok eşya olacaksa yerleşimi önce Python'da arka plan + eşyalarla küçük bir önizleme olarak denemek, tarayıcıyı açmaktan çok daha hızlı.
- Otel 15 eşyayla kalabalık. Bir sonraki adım arka sıradaki eşyaları biraz küçültmek ya da raflara almak olabilir.

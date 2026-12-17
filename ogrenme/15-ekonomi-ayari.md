# 15 · Ekonomi ayarı (2026-12-18)

**Ne oldu:** Gerçek oyun koduyla (src/core) oturum bazlı bir oyuncu benzetimi yapıldı: günde 4 × 10 dk oynayan "hevesli" ve 2 × 10 dk oynayan "sıradan" oyuncu; çevrimdışı kazanç, altın kedi, sepetli yaya, günlük ödül dahil. Mevcut denge testleri (balance.test.js) bunları saymadığı için tablo iyimser görünüyordu.

**Bulgu:** İlk 10 dakika iyiydi, ama altın pati bonusu doğrusaldı (+%10/pati) ve pati kazancı kazançla birlikte büyüdüğü için üretim kaçıyordu (30. günde 5e21). Hevesli oyuncu bütün içeriği 5–7 günde bitiriyordu; Google'ın 14 günlük kapalı testi için kısa.

**Ayar:**
- Altın pati çarpanı `1 + 0,3 × √pati` (Kraliyet `0,45`). Az pati hâlâ güçlü (1 pati +%30), çok pati kaçmıyor.
- Çevrimdışı kazanç üretimin yarısı (`OFFLINE_RATE = 0.5`).

**Sonuç (benzetim):** hevesli oyuncu otel 7. gün, içerik sonu ~9. gün; sıradan oyuncu otel 12. gün, içerik sonu ~20. gün. İlk dakikalar değişmedi (bahçe ~7 dk).

**Bir dahaki sefere:** Denge testine çevrimdışı, yoldan geçen ve altın kediyi de katan oturum benzetimi eklenmeli; tek oturumluk "sürekli oynama" testi gerçek oyunu temsil etmiyor.

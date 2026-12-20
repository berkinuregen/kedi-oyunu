# 17 · Mağaza ekran görüntüleri ve metinleri (2026-12-21)

**Ne oldu:** App Store için 6.9" iPhone boyutunda (1320×2868) 7 kare, İngilizce ve Türkçe üretildi; mağaza metinleri `docs/magaza-metinleri.md`'de.

**Nasıl:**
- `tools/magaza/shots.spec.js` (Playwright): 440×956 görüntü alanı × 3 piksel oranı = tam 1320×2868. Geliştirme parametreleriyle (`?debug=1&venue=…&items=…&kittens=…`) her mekân hazır kurulur; yeni `breeds=` parametresi sahneye farklı cinsler koyar. İpucu ve bildirimler CSS ile gizlenir.
- `tools/magaza/cercevele.py` (Pillow): ham görüntüyü küçültüp yuvarlak köşeli çerçeveye koyar, üstüne iki satır başlık yazar (Jersey 15, sitedeki piksel font). Çıktıda alfa kanalı yok (App Store şeffaflığı kabul etmez).
- Ham ve çerçeveli dosyalar repoya girmez (lisanslı kedi çizimleri içeriyor, repo herkese açık); komutla yeniden üretilir.

**Bir dahaki sefere:** Oyun değişince iki komut yeter: `npx playwright test -c tools/magaza && python3 -I tools/magaza/cercevele.py`. Playwright `webServer` komutu config dosyasının klasöründe çalışır; alt klasördeki config için `cwd` vermek gerekti.

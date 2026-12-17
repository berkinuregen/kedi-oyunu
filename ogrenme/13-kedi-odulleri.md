# 13 – Kedi ödülleri

**Ne yaptık:** Yeni kedinin bir şey kazandırmadığı hissini düzelttik. Her cins nadirliğine göre üretim bonusu veriyor (yaygın %3 … efsane %35, yıldızla ×2'ye kadar); nadir ve üstü cinslerin birer özel yeteneği var (dokunuş ×2, sepet indirimi, altın kedi sıklığı…). Açılış ekranı ve albüm bunu açıkça söylüyor.

**Neden böyle:**
- Ödül zaten vardı (+%1) ama *görünmüyordu*. Oyuncunun hissettiği ödül, ekranda okuduğu ödüldür. İlk iş yazmak, ikinci iş büyütmek.
- Bütün sayılar tek dosyada (`src/core/perks.js`); ekonomi de metinler de oradan okuyor. Sayı değişince metin kendiliğinden doğru kalır.
- Yetenekler oyunun *farklı* düğmelerine dokunuyor (dokunuş, sepet, altın kedi, çevrimdışı). Böylece her kedi "kendine has" hissettiriyor.

**Denge dersi:** Kalıcı bir çarpan (sahiplendirmede kaybolmayan) idle oyunda bileşik etki yapar. +%5/15/40/100 ile otel 117 saatten 35 saate indi; mekân fiyatını ya da pati tabanını artırmak bunu düzeltmedi, çünkü hız erken turlarda kazanılıyordu. Çözüm: yüzdeleri düşürmek ve hızlanmayı bilerek kabul etmek (otel ~60 saat). Simülasyon testi (`tests/balance.test.js`) olmasa bunu ancak oyuncular söylerdi.

**Bir dahaki sefere:** Kalıcı bonus eklerken önce simülasyonu bir değer taramasıyla çalıştır (`SIM_LOG=... npx vitest run tests/balance.test.js`), sonra sayıları seç.

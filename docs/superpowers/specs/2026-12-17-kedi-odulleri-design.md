# Kedi ödülleri (2026-12-17)

## Neden
Yeni cins açılınca oyuncu bir şey kazandığını hissetmiyor. Bugün her cins +%1, her ★ +%0,5 üretim veriyor (`globalMultiplier`), ama açılışta söylenmiyor, nadirlik fark etmiyor, 17 cinsin hepsi toplam %17. Hedef: sepet açmak ve albüm doldurmak heyecanlı olsun, her yeni cins "bu işime yaradı" dedirtsin.

## Hedefler
- Cins üretim bonusu nadirliğe göre: yaygın +%5, nadir +%15, epik +%40, efsane +%100. Her ★ cinsin bonusunu %20 büyütür (5★ = ×2). Cins bonusları toplanır: `1 + Σ bonus`. Eski +%1/cins ve +%0,5/★ kalkar.
- Nadir, epik ve efsane cinslerin ayrıca birer **özelliği** var (yıldızla değişmez):

| Cins | Nadirlik | Özellik |
|---|---|---|
| Siyam | nadir | Dokunuşlar ×2 |
| Sfenks | nadir | Yoldan geçen ödülü ×3 |
| Çikolata Siyam | nadir | Sepetler %15 ucuz |
| Rus Mavisi | nadir | Yeni cins garantisi 7. sepette (10 yerine) |
| Duman | nadir | Coşku +15 sn |
| Lila Tekir | epik | Her 3. altın kedi bedava sepet (5 yerine) |
| Gece | epik | Çevrimdışı kazanç sınırı +4 saat |
| Bulut | epik | Coşku ×7 (×5 yerine) |
| İnci | epik | Mekânlar %20 ucuz |
| Altın | efsane | Altın kedi 2 kat sık gelir |
| Kraliyet | efsane | Her altın pati +%15 (+%10 yerine) |

- **Görünürlük:** açılış ekranında "YENİ!" altında büyük ödül satırı ("+%15 üretim" ve varsa özellik); tekrar çıkışta ★ ile artan bonus. Albüm kartında cinsin bonusu ve özelliği; kilitli kartta nadirliğin bonusu ve "?" özellik. Albüm bonusu satırı yeni hesapla.
- Cinsler ve yıldızlar sahiplendirmede kalır (değişmedi), yani ödüller kalıcıdır.

## Hedef dışı
Yeni cins, yeni çizim, kayıt şeması değişikliği (veri zaten `breeds` + `stars`).

## Anti-hedefler
- Denge bozulması: `tests/balance.test.js` aralıkları (bahçe 10–25 dk, kafe 120–300 dk, ilk sahiplendirme 6–20 sa, otel 100–250 sa, taşınma ≥ %50) korunmalı; tutmazsa yüzdeler düşürülür, özellikler kalır.
- Metinlerde yanlış sayı: her sayı aynı veriden (`src/core/perks.js`) okunur.

## Yaklaşımlar
1. **Tek veri modülü (`perks.js`) + çağıranlar oradan sorar** ✅ — bonus tablosu ve özellikler tek yerde, UI ve ekonomi aynı fonksiyonları kullanır.
2. Özellikleri `breeds.json`'a gömmek — veri dağınık değil ama metin/sayı mantığı JSON'da kalır, test zor.
3. Sadece üretim bonusu (özelliksiz) — basit ama "her kedinin kendine has işi" hissini vermez.

## Builder'a kalan
Metin ifadeleri, açılış ekranında satırın animasyonu, albüm kartında yerleşim.

# Kedi ödülleri (2026-12-17)

## Neden
Yeni cins açılınca oyuncu bir şey kazandığını hissetmiyor. Bugün her cins +%1, her ★ +%0,5 üretim veriyor (`globalMultiplier`), ama açılışta söylenmiyor, nadirlik fark etmiyor, 17 cinsin hepsi toplam %17. Hedef: sepet açmak ve albüm doldurmak heyecanlı olsun, her yeni cins "bu işime yaradı" dedirtsin.

## Hedefler
- Cins üretim bonusu nadirliğe göre: yaygın +%3, nadir +%6, epik +%15, efsane +%35 (ilk öneri +%5/15/40/100 idi; denge simülasyonunda oteli ~35 saate çektiği için düşürüldü). Her ★ cinsin bonusunu %20 büyütür (5★ = ×2). Cins bonusları toplanır: `1 + Σ bonus`. Eski +%1/cins ve +%0,5/★ kalkar.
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
- Denge bozulması. Sonuç (Claude'un kararı): her hissedilir yüzde ilerlemeyi hızlandırıyor (cinsler sahiplendirmede kaldığı için bonus kalıcı). Ölçülen: kafe ~108 dk, ilk sahiplendirme ~10,5 sa, Çatı ~40 sa, Otel ~60 sa (önce ~117 sa). Mekân fiyatı ve pati tabanı artırmak oteli kayda değer geciktirmedi. Test aralıkları kafe 90–300 dk, otel 50–250 sa olarak genişletildi; taşınma ≥ %50 ve diğer aralıklar korunuyor. Özelliklerin dengeye etkisi ölçülemeyecek kadar küçük.
- Metinlerde yanlış sayı: her sayı aynı veriden (`src/core/perks.js`) okunur.

## Yaklaşımlar
1. **Tek veri modülü (`perks.js`) + çağıranlar oradan sorar** ✅ — bonus tablosu ve özellikler tek yerde, UI ve ekonomi aynı fonksiyonları kullanır.
2. Özellikleri `breeds.json`'a gömmek — veri dağınık değil ama metin/sayı mantığı JSON'da kalır, test zor.
3. Sadece üretim bonusu (özelliksiz) — basit ama "her kedinin kendine has işi" hissini vermez.

## Builder'a kalan
Metin ifadeleri, açılış ekranında satırın animasyonu, albüm kartında yerleşim.

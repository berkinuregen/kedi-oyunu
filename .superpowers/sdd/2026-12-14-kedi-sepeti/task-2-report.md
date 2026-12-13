# Task 2 raporu
Status: DONE
- build_assets.py: sepet şeridi (32x32 x5: kapalı, 3 sallanma, açık; hasır, kurdele, fiyonk, içinde kedi kulakları + sıcak ışık), build_fx (CC0 sayfalar ölçeksiz kopya + manifest.json, JSON'dan kare bilgisi), frame-{yaygin,nadir,epik,efsane} 9-dilim (efsane sol üst köşede parıltı), icon-star, icon-basket.
- fx eşlemesi: yaygin=hit-spark-white-32, nadir=magic-ice-48, epik=magic-arcane-48, efsane=magic-holy-48, gold-sparkle=explosion-gold-48.
- LISANSLAR.md 2 satır, ogrenme/09 bölümü, test genişletildi.
- npm run assets geçti; vitest 208/208.
- Önizlemeler: .superpowers/sdd/2026-12-14-kedi-sepeti/task-2-screens/
- Not: sepet sallanması satır kaydırma ile; açık karede kapak yukarıda arkaya devrik.

## Fix round 1
- Sepet baştan çizildi: alçak oval hasır sepet, açık elips ağız (24x10, açık iç halka), 2px kalın kulp, 2x2 hücreli hasır, sol ağız köşesinde küçük kırmızı fiyonk; kurdele ve kubbe kapak kaldırıldı. Kedi kafası + üçgen kulaklar (pembe iç) ağızdan görünür; açık karede kafa yukarıda, gözler, burun, ışık huzmeleri.
- Sallanma: kapalı, sol (eğim 3 + 1px basık), sağ, sol (eğim 2); taban sabit.
- Çerçeveler: nadir/epik daha parlak kenar ve dolgu; efsane dört köşede parıltı pikseli.
- Şerit 160x32, testler aynı: assets geçti, vitest yeşil.

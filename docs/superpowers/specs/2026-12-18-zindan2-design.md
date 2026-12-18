# Zindan 2 — tasarım + plan (2026-12-18)

## Neden
Kullanıcı (telefonda denedi): "çok çiğ; kedi vuruyor ama gücü ne, nasıl gelişiyor belli değil; kedi değiştirilemiyor; dövüş hep aynı; her şey detaysız". Seçtikleri: seviye/deneyim, ekipman, cins yetenekleri, açıklayıcı ekran.

## Kararlar (kullanıcı onayladı)
- **Tur tur dövüş:** her tur oyuncu Pençe / Kaçın / Miyav-şok / Yetenek seçer. Düşman sıradaki hamlesini önceden gösterir. Otomatik düğmesi.
- **Seviye 1–50, deneyim:** dövüşten XP; "Eğit" mırlamayla bir seviye atlatır. Eski eğitim seviyesi L → seviye 1+L.
- **Ekipman:** Tasma (can), Pençelik (saldırı), Zil (kritik). Nadirlik yaygın/nadir/epik/efsane. Kedi başına takılır; boz → mırlama. Kedinin üstünde görünmez (kısıt, kullanıcıya söylendi), simgeyle yanında.
- **Cins yetenekleri (dövüş başına 1):** ziyafet (can %40) sarman/krem/cikolata; cift (iki tam vuruş) siyam/tekir/lila; kritik (×3 kesin kritik) sfenks/altin; gorunmez (sonraki 2 düşman hamlesi ıska) siyah/gece/duman; korkut (düşman 2 tur bekler) kraliyet/rusmavisi; tirmala (3 tur ×0,5 kanama, zırh deler) kizil/bulut; kalkan (3 tur hasar ×0,4) beyaz/inci.
- **Açıklayıcı ekran:** ❤ can, ⚔ saldırı, ✦ kritik ve kaynakları (nadirlik, yıldız, seviye, ekipman); dövüşte sayılar, düşman özelliği, hamlenin etkisi.
- **Kedi değiştir:** düğme hep görünür; tek kedi varsa açıklama.

## Sayılar
- Taban can/saldırı: yaygın 50/10, nadir 60/12, epik 75/15, efsane 95/19. ×(1+0,15·yıldız) ×(1+0,08·(sv−1)) + ekipman. Kritik %5 + zil; kritik ×2.
- XP: sonraki seviye = round(10·sv^1.5). Kat XP = round(4·1,065^L)·(patron 4). Eğit bedeli = max(100, gelir/sn·60)·1,15^(sv−1).
- Düşman (L = bölüm·10+kat−1, s = 1,065^L): can 30s (patron ×2,5), saldırı 6s (patron ×1,4).
- Niyetler: saldırı (×1), güçlü (×2), hazırlık (hasar yok; iptal edilmezse sonraki tur ×3), iyileşme (yalnız patron; %25). Kaçın: alınan ×0,25, verilen ×0,5. Miyav-şok: hazırlık/iyileşmeyi iptal, verilen ×0,3. Pençe ×1.
- Özellik: fare hızlı (normal saldırı 2×0,6), yarasa kaçak (%25 ıska), kuzgun dalışçı (güçlü daha sık), köpek zırhlı (alınan ×0,7; kritik ve kanama deler).
- Eşya düşmesi: kat %15, patron %100 (daha iyi nadirlik). Değer: can 8·s', saldırı 2·s', kritik 2/3/5/8 %; nadirlik ×1/1,5/2,2/3,2; s' = 1,065^L. Envanter en çok 30. Boz = max(50, gelir/sn·30)·nadirlik çarpanı.
- Enerji, bölümler, tasma (+%5), kayıpta ganimetin yarısı, derin bölüm ×(1+0,25·bölüm): aynı kalır.

## Denge sonrası (otomatik oyun simülasyonu)
- Düşman/eşya büyümesi 1,065 yerine **1,06**; kat XP'si round(**6**·1,06^L). Eğitimsiz Sarman bodrumu ~16 koşuda bitirir.

## Plan
1. `src/core/dungeon.js` yeniden: istatistik, XP/seviye, eğitim, ekipman (takma/çıkarma/bozma), tur motoru (`beginFight`, `act`, `autoAction`), ödüller, kayıt + eski kayıt çevirisi. Testler `tests/dungeon.test.js` (yeniden) + denge simülasyonu.
2. Eşya simgeleri: `scripts/dungeon-art.py` (tasma, pençelik, zil 16×16).
3. `src/ui/dungeon.js` yeniden: kedi kartı (istatistik + kaynaklar, XP çubuğu, yetenek), kedi seçici, ekipman yuvaları + envanter, tur tur dövüş ekranı (niyet balonu, hamle önizlemeleri, günlük satırı, otomatik), sonuç (XP, seviye atlama, eşya).
4. 7 dil, e2e, belge; gözden geçirme; birleştir; `cap sync ios`.

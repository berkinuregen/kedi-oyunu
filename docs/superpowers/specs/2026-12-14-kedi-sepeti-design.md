# Kedi Sepeti (gacha) — tasarım

Tarih: 2026-12-14 · Onay: kullanıcı ("Olsun bunu yapalım"; grafikler mümkün olduğunca internetten bulunan uygun piksel sanat)

## Niyet

Kedi cinsleri bugün sabit anlarda açılıyor (eşyanın ilk alımı, mekân, kazanç). Kullanıcı bunun yerine
rastgele, nadirliğe göre düşen bir sistem istiyor: "acaba ne çıkacak" heyecanı, toplama isteği ve
uzun vadede de anlamlı kalan bir çekiliş.

## Hedefler

- Cinsler yalnızca **Kedi Sepeti** açarak gelir; eski otomatik açılma kuralları kalkar (başlangıç sarmanı hariç).
- Dört nadirlik, görünür çıkma oranları, mekâna göre büyüyen havuz.
- Tekrar çıkan kedi boşa gitmez (yıldız); 10 sepette bir yeni cins garantisi.
- Açılış anı keyifli: sepet sallanır, açılır, nadirlik renginde ışık patlar.

## Hedef dışı / yapılmayacaklar

- Gerçek para, reklam, satın alma — yok (v1.0 kararı sürüyor).
- Yeni kedi cinsi çizimi yok; mevcut 17 cins kullanılır.
- Kediler arası farklı yetenek yok; her cins aynı bonusu verir.

## Anti-hedefler (çalışsa bile başarısızlık sayılır)

- Mevcut oyuncunun açılmış cinsini kaybetmesi.
- Oranların gizli olması ya da gösterilenle farklı olması.
- Sepetin eşya satın almayı anlamsızlaştıracak kadar ucuz ya da hiç açılamayacak kadar pahalı olması.

## Kurallar

### Nadirlik ve havuz

| Nadirlik | Ağırlık | Renk | Cinsler (havuza girdiği mekân) |
|---|---|---|---|
| Yaygın | 60 | gri/beyaz | sarman, siyah, tekir, kızıl, krem (sokak); beyaz (bahçe) |
| Nadir | 28 | mavi | siyam (sokak); sfenks, rus mavisi (bahçe); çikolata, duman (kafe) |
| Epik | 10 | mor | lila (bahçe); gece, bulut (çatı); inci (otel) |
| Efsane | 2 | altın | altın (kafe); kraliyet (otel) |

- Havuz = mevcut turda ulaşılan mekâna kadar (dahil) olan mekânların cinsleri. Sarman başlangıçta sahip olunur ama havuzdadır (tekrar çıkınca yıldız alır).
- Çekiliş: önce nadirlik seçilir; ağırlıklar yalnızca havuzda en az bir cinsi olan nadirlikler arasında
  yeniden normalize edilir. Sonra o nadirlikteki havuz cinslerinden biri eşit olasılıkla seçilir.
- Albümde gösterilen oranlar bu normalize edilmiş, o anki gerçek oranlardır (yüzde, bir ondalık).
- Veri: `breeds.json` içinde her cinse `rarity` ve `pool` (mekân id) alanı; eski `unlock` kaldırılır
  (sarman `pool: sokak`, `rarity: yaygin`, başlangıçta sahip).

### Şans garantisi

- `pity` sayacı yeni cins çıkmayan her açılışta +1, yeni cins çıkınca 0 olur.
- Sayaç 9'dayken açılan sepet, havuzda sahip olunmayan cins varsa, mutlaka yeni cins verir
  (nadirlik yine ağırlıkla seçilir ama yalnızca sahip olunmayan cinsleri olan nadirlikler arasından).
- Havuzdaki her cins zaten sahipliyse garanti devreye girmez.

### Tekrar çıkan kedi

- Sahip olunan cins tekrar çıkarsa o cinse **+1 yıldız** (en fazla 5).
- Her yıldız üretime +%0,5: üretim çarpanına `(1 + 0.005 × toplam yıldız)` eklenir
  (mevcut `(1 + 0.01 × cins sayısı)` aynen kalır).
- 5 yıldızlı cins tekrar çıkarsa: o anki sepet fiyatı kadar mırlama geri verilir (açılıştan önceki
  fiyat; ücretli açılışta ödenen tutar). İadeli ücretli açılış da `n`'yi artırır: mırlamalar geri gelir ama
  bir sonraki fiyat %15 yüksektir; iade ≤ fiyat olduğu için sonsuz döngü olmaz.

### Yavru başlar, yıldızla büyür (kullanıcı isteği)

- Sepetten çıkan yeni cins sahneye **yavru** olarak gelir ve yıldız aldıkça büyür:
  sahne ölçeği `0.5 + 0.1 × yıldız` (0★ %50, 5★ tam boy). Mevcut yavru çizimiyle aynı ölçek mantığı.
- Yıldız artınca sahnede küçük bir büyüme efekti (puf + kalp) ve açılış ekranında "Büyüdü! ★N".
- Albümde cins kartında boy aşaması yazar: 0–1★ "Yavru", 2–4★ "Genç", 5★ "Yetişkin".
- Yeni oyuncunun başlangıç sarmanı da yavru başlar (0★). Sarman Yaygın olarak sokak havuzundadır;
  tekrar çıktıkça yıldız toplayıp büyür. *(Bizim kararımız; Yaygın sayısı 6 olur.)*
- Eski kayıtlarda güncellemeden önce açılmış cinsler (`legacyAdult` listesi) tam boy kalır; yıldızları
  0'dan başlar ve bonus vermeye devam eder. Kimsenin yetişkin kedisi küçülmez. *(Bizim kararımız.)*
- Bu, mevcut "eşyanın her 10. alımında doğan yavru" sisteminden ayrıdır; o sistem aynen kalır.

### Sepet fiyatı

- Fiyat üretime bağlıdır, böylece her mekânda anlamlı kalır:
  `fiyat = max(TABAN, SÜRE_SN × coşkusuz üretim/sn) × BÜYÜME^n`, `n` = bu turda mırlamayla açılan
  sepet sayısı (sahiplendirmede 0'a döner). Bedava sepetler `n`'yi artırmaz. Başlangıç değerleri
  (simülasyonla ayarlanır): TABAN 100, SÜRE_SN 20, BÜYÜME 1.15 (simülasyonla ayarlandı; ilk önerilen 120 sn / 1.35 ilk turda yalnızca 4–6/10 cins topluyordu). *(Bizim kararımız — sabit tabanlı
  fiyat kafe/otelde anlamsızlaşırdı.)*
- Denge hedefleri (sabitleri plan aşamasında simülasyonla ayarla): ilk sepet oyunun ilk ~2 dakikasında
  alınabilir; denge simülasyonundaki ilk turda oyuncu, gelirinin ~%10'unu sepete ayırarak kafeye
  varmadan sokak + bahçe havuzunun çoğunu toplar; mevcut süre hedefleri (ilk sahiplendirme 6–20 sa,
  Kedi Oteli 100–250 sa) korunur.

### Bedava sepet

- Turda her yeni mekâna ilk ulaşınca +1 (her turda yeniden; bahçe, kafe, çatı, otel).
- Günlük ödülün 7. günü +1 (altın patiye ek).
- Altın kedi: her 5. altın kedi dokunuşunda +1 (altın kedi 3–6 dakikada bir geldiği için her
  dokunuşta vermek çekilişi değersizleştirirdi; bu kullanıcının onayladığı "altın kedi bedava sepet
  verir" fikrinin hız sınırlı hali).
- Bedava sepetler birikir ve kayıtta saklanır; albümde "Bedava aç (N)" düğmesi.

### Kalıcılık ve sahiplendirme

- Cinsler, yıldızlar, `pity` ve biriken bedava sepetler sahiplendirmede korunur.
- `n` (bu turdaki ücretli açılış) sıfırlanır.
- Kayıt: v2 içinde isteğe bağlı yeni alanlar (`stars`, `basket: { paid, free, pity }`); şema sürümü
  artmaz, eksik alan varsayılanla yüklenir, geçersiz değer diğer alanlar gibi reddedilir.
- Mevcut kayıtlar: açılmış cinsler aynen kalır, yıldız 0, `stats.baskets` 0. Eski kayıtla ilk
  yüklemede bir kerelik **3 bedava sepet** hoş geldin hediyesi (eşya/mekân artık cins açmadığı için
  kaybedilen ilerlemeyi telafi eder). *(Bizim kararımız.)*
- Havuz ve "turda ulaşılan mekân" tur başınadır: sahiplendirmeden sonra havuz sokağa döner, mekân
  bedava sepetleri yeniden kazanılır. Sonraki turlarda eski cinsler yıldız toplar — istenen uzun
  vade döngüsü budur. *(Bizim kararımız.)*

### Görsel ve akış

- Albüm sekmesinin üstünde Kedi Sepeti kartı: sepet görseli, fiyat düğmesi, bedava sepet düğmesi
  (varsa), "Oranlar" düğmesi (nadirlik başına yüzde + garanti açıklaması), garanti sayacı ("Yeni kedi
  garantisine 3 sepet").
- Açılış ekranı (tam ekran katman): sepet 3 kez sallanır → kapak açılır → nadirlik renginde ışık
  patlaması → kedi `idle` animasyonuyla belirir; ad, nadirlik etiketi, "YENİ!" ya da "★ +1" ya da
  "+N mırlama". Efsanede ekran kısa süre parlar. Dokununca atlanır/kapanır.
- Albüm ızgarası: kartlar nadirlik renginde çerçeve, yıldızlar; sahip olunmayan cinsler siluet +
  nadirlik + "Havuzda" ya da "<mekân> ile havuza girer".
- Eski "yeni cins açıldı" bildirimi yerine açılış ekranı kullanılır.
- Ses: mevcut Web Audio sesleriyle; nadirliğe göre farklı jingle.

### Görseller (kullanıcı isteği: mümkün olduğunca internetten uygun piksel sanat)

- Işık patlamaları: **Free Pixel Effects** — cs5475, CC0 1.0
  (https://store.godotengine.org/asset/cs5475/free-pixel-effects/). Eşleme: Yaygın `hit-spark-white-32`,
  Nadir `magic-ice-48`, Epik `magic-arcane-48`, Efsane `magic-holy-48` (+ `explosion-gold-48` parıltı).
  İndirildi: `assets-src/free-pixel-effects/` (LICENSE.txt ile); `assets/LISANSLAR.md`'ye satır eklenecek.
- Sepet: CC0 sandık/sepet adayları OpenGameArt ve Kenney'de var ama bu ortamdan otomatik
  indirilemiyor. Sepet `tools/build_assets.py` ile mevcut eşyalarla aynı tarzda çizilir (kapalı,
  3 sallanma karesi, açık). Kullanıcı ileride bir paket indirirse yerine konabilir.
- Nadirlik çerçeveleri ve yıldız ikonu: mevcut 9-dilim UI üretimine eklenir.

### Başarımlar

- `breeds5`, `breedsAll` aynen kalır. Yeni iki başarım: "İlk efsane" (efsane cins), "10 sepet"
  (toplam açılan sepet ≥ 10, bedava dahil; bunun için `stats.baskets` sayacı). `breeds5` ilk turda
  garanti sayesinde ulaşılabilir; `breedsAll` birkaç tur sürer — kabul. *(Bizim kararımız.)*

## Kısıtlar

- TR ve EN her metin; test düğmeleri yalnızca DEV ("+5 bedava sepet").
- Rastgelelik test edilebilir olmalı: çekiliş fonksiyonu `rng` parametresi alır.
- Mevcut testler ve e2e akışları yeşil kalır.

## Yaklaşımlar

1. **Mırlamayla satın alınan + olaylarla bedava sepet (seçilen).** Eşyalarla aynı parayı paylaşır,
   oyuncuya "eşya mı, sepet mi" kararı verdirir; bedava sepetler var olan anları (mekân, altın kedi,
   günlük seri) ödüllendirir.
2. Yalnızca olaylarla kazanılan sepet. Basit ama çekiliş sıklığı oyuncunun elinde değil; uzun turda sıkıcı.
3. Ayrı bir "mama" para birimi. Daha çok gacha hissi verir ama yeni bir ekonomi katmanı ve dengesi
   gerektirir; v1 için fazla.

Kullanıcı 1'i onayladı.

## Yapanın kararına kalanlar

- Sepet fiyat sabitleri (hedeflere göre simülasyonla).
- Açılış animasyonunun kare sayıları ve süreleri (toplam ~1,5–2,5 sn, atlanabilir).
- Sepet çiziminin ayrıntısı.

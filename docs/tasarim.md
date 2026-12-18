# Meowtown (Kedi Oyunu) – Tasarım Belgesi

Tarih: 2026-12-13 · Çalışma adı: `kedi-oyunu` (mağaza adı yayından önce birlikte konacak)

## Amaç ve neden

- Google Play ve App Store'da yayınlanan, ilgi çekici, kedi temalı bir idle clicker oyun.
- Asıl amaç **öğrenmek**: bir mobil oyunu fikirden mağazaya kadar götürmenin bütün sürecini (geliştirme, cihazda test, imzalama, mağaza sayfası, test süreci, yayın, güncelleme) baştan sona deneyimlemek.
- Bu yüzden her aşama `ogrenme/` klasörüne kısa notlarla belgelenir: ne yapıldı, neden, bir dahaki sefere nasıl yapılır.

## Hedefler

- Küçük ama **bitmiş** bir ilk sürüm (1.0), iki mağazada yayında.
- 1.1 güncellemesinde ödüllü reklam (para kazanmayı ve güncelleme yayınlamayı ayrı ayrı öğrenmek için).
- Mağazada göze çarpan ikon ve ekran görüntüleri.

## Hedef dışı (1.0'da yok)

Reklam, uygulama içi satın alma, prestige sıfırlaması, online skor tablosu, hesap/giriş, bulut kaydı, bildirim.

## Anti-hedefler (çalışsa bile başarısızlık sayılır)

- Yarım kalan büyük bir oyun. Kapsam büyürse 1.0 küçültülür, eklemeler güncellemeye kalır.
- Stil karmaşası: farklı sanatçıların asset'leri karışık görünmemeli.
- Oyuncu 10 dakikada sıkılıyorsa (ekonomi dengesi) oyun bitmiş sayılmaz.
- Lisansı belirsiz bir asset kullanmak.

## Yaklaşımlar (değerlendirilen)

| Yol | Artısı | Eksisi |
|---|---|---|
| **Web (HTML/JS) + Capacitor** ✅ seçildi | Tarayıcıda anında görülür, tek kod iki mağaza; öğrenme enerjisi mağaza sürecine gider; kullanıcı OD Band oyununu aynı yöntemle yaptı | Yoğun aksiyon oyunlarında zayıf (idle için sorun değil) |
| Godot | Gerçek oyun motoru, iyi performans | Yeni motor + yeni dil + mağaza süreci aynı anda: odak dağılır |
| Unity | Sektör standardı, olgun reklam araçları | 2D idle için çok ağır, en dik öğrenme eğrisi |

Görseller için: yapay zekâ ağırlıklı üretim, elle çizim, sade vektör ve **ücretsiz CC0 paket + tamamlama** değerlendirildi; sonuncusu seçildi (maliyet ~0, lisans okumayı ve asset üretmeyi öğretir, tek elden çıkmış gibi görünür).

## Görsel tarz (deneme ile doğrulandı)

- **Kediler:** Luiz Melo – *Pet Cats Pack* (https://luizmelo.itch.io/pet-cat-pack), **CC0**. 6 kedi (sarman, siyah, siyam, sfenks, beyaz uzun tüy, tekir), her biri 12 animasyon, 50×50 kare (kedi ~20×14 px). Lisans dosyası projede saklanır.
- **Yeni kediler:** renk değiştirme aracı ile türetilir (HLS dönüşümü, göz renkleri korunur). Denemede kızıl, krem, Rus mavisi üretildi.
- **Yeme animasyonu:** Idle karesinden kafa bölgesi (x≥30, y<27) 0–5 px aşağı kaydırılarak türetilir; boyun pikselleri elle düzeltilecek.
- **Mekânlar ve eşyalar:** paketin ölçeğinde, kodla/pixel editörde çizilen pixel art. Sahne çözünürlüğü dikey ekrana göre ~112×110 mantıksal piksel, tam sayı katlarıyla büyütülür (`image-rendering: pixelated`).
- **Arayüz:** Kenney UI Pack (CC0) veya aynı tarzda sade pixel arayüz.
- **İkon:** oturan kedi büyütülmüş + mama kabı + kalp, düz renkli arka plan (deneme taslağı mevcut).
- Deneme dosyaları: `/private/tmp/claude-501/s/073665577708/scratchpad/spike/` (geçici; kalıcı olanlar projeye yeniden üretilir).

## Oyun tasarımı

### Ekran (dikey)

```
┌─────────────────────┐
│  [ mekân sahnesi ]  │  ekranın üst ~%45'i; kediler + alınan eşyalar görünür
├─────────────────────┤
│   ♥ 12.4K mırlama   │
│     +85 / saniye    │
├─────────────────────┤
│ 🥣 Mama kabı   x3   │  kaydırılabilir yükseltme listesi
│ 📦 Karton kutu x12  │
│ 🛏 Minder   kilitli  │
├─────────────────────┤
│ [Eşyalar][Albüm][⚙] │  alt sekmeler
└─────────────────────┘
```

### Döngü

- **Para birimi: mırlama.** Sahnedeki bir kediye dokununca mırlama kazanılır (kedi miyavlar/kalp çıkar).
- **Eşyalar** mırlamayla alınır; her eşya saniyede mırlama üretimi ekler ve sahnede görünür. Fiyat: `taban × 1.15^sahip_olunan`.
- **Kilometre taşları:** bir eşyadan 25 / 50 / 100 adet → o eşyanın üretimi ×2.
- **Sevgi eli** (dokunma yükseltmesi): ilk fiyat 100, her seviyede ×5; her seviye dokunma değerini ikiye katlar. Dokunma ayrıca saniyelik üretimin %5'ini ekler (oyunun ilerisinde dokunmanın anlamsızlaşmaması için).

### Eşyalar (başlangıç değerleri – dengeleme sırasında değişebilir)

| # | Eşya | Taban fiyat | Mırlama/sn (adet başı) | Mekân |
|---|---|---|---|---|
| 1 | Mama kabı | 15 | 0.1 | Sokak |
| 2 | Karton kutu | 100 | 1 | Sokak |
| 3 | Yün yumağı | 1.1K | 8 | Sokak |
| 4 | Minder | 12K | 47 | Bahçe |
| 5 | Tırmalama tahtası | 130K | 260 | Bahçe |
| 6 | Kedi evi | 1.4M | 1.4K | Bahçe |
| 7 | Kedi ağacı | 20M | 7.8K | Kafe |
| 8 | Kafe tezgâhı | 330M | 44K | Kafe |
| 9 | Espresso Makinesi | 5.1B | 260K | Kafe |
| 10 | Hamak | 75B | 1.6M | Çatı |
| 11 | Kedi Tüneli | 1.1T | 10M | Çatı |
| 12 | Teleskop | 16T | 65M | Çatı |
| 13 | Kedi Süiti | 2.4e14 | 420M | Otel |
| 14 | Kedi spası | 3.6e15 | 2.8B | Otel |
| 15 | Su Çeşmesi | 5.5e16 | 19B | Otel |

### Mekânlar

1. **Sokak köşesi** (başlangıç) – akşam, tuğla duvar, karton kutu, sokak lambası.
2. **Arka bahçe** – 25K mırlamaya satın alınır.
3. **Kedi kafe** – 100M mırlamaya satın alınır.
4. **Çatı katı** – 5T (5e12) mırlamaya satın alınır.
5. **Kedi oteli** – 500T (5e14) mırlamaya satın alınır.

Mekânlar sırayla, eşya listesindeki satırdan satın alınır (bkz. Mekânı satın alma).

Taşınma tur boyunca kalıcıdır (yalnızca sahiplendirme sokağa döndürür). Taşınınca önceki mekânların eşyaları yenilenir: adetleri ve geliştirmeleri sıfırlanır, harcanan mırlama geri verilir; yeni mekânda o eşyaların mekâna özgü sürümleri 0'dan alınır (bkz. Mekân eşyaları).

### Kediler ve albüm

- 17 cins: paketteki 6 + renk türevleri ve özel cinsler; her cinsin nadirliği (yaygın, nadir, epik, efsane) ve havuzu (mekân) vardır.
- Cinsler eşya alımı ya da mekân açılışıyla **açılmaz**; yalnızca Kedi Sepeti ile gelir (aşağıya bak).
- Sahnedeki kedi sayısı sahip olunan cinslerle artar; aynı anda en fazla 6 kedi görünür. Kediler rastgele animasyonlar arasında geçer (oturma, yalanma, uyuma, gerinme, yeme).
- **Albüm** sekmesi: açılan cinsler animasyonlu, kilitliler siluet.

### Kedi Sepeti (gacha)

- **Havuz:** turdaki mekâna kadar (dahil) mekânların cinsleri; sahiplendirmede sokağa döner.
- **Oranlar:** nadirlik ağırlıkları yaygın 60, nadir 28, epik 10, efsane 2; havuzda cinsi olmayan nadirlik çıkarılıp kalanlar yeniden normalize edilir. Albümdeki "Oranlar" penceresi çekilişle aynı fonksiyondan (`basketOdds`) okur.
- **Garanti:** 9 sepet üst üste yeni cins çıkmazsa 10. sepet sahip olunmayan bir cins verir.
- **Yıldız:** tekrar çıkan cins +1★ (en çok 5★), üretime etkisi "Kedi ödülleri (2026-12-17)" bölümünde (cins bonusunu her ★ %20 büyütür); 5★ tekrar çıkarsa sepet parası iade. Sahnede cins kedisi `0.7 + 0.06 × yıldız` ölçeğinde büyür (2026-12-18'e kadar `0.5 + 0.1 × yıldız`) (eski kayıttaki cinsler tam boy).
- **Fiyat:** `max(100, 20 × üretim/sn) × 1.15^n` mırlama (n = turdaki ücretli açılış).
- **Bedava sepet:** turda yeni mekâna ilk ulaşınca, günlük 7. gün, her 5. altın kedi dokunuşu, eski kayıt için bir kerelik 3.
- **Denge (ölçülen):** ilk sahiplendirme 16,2 saat, Çatı 76,0 saat, Otel 142,3 saat.
- Açılış katmanı: sepet düşer, 3 sallanma, nadirlik renginde ışık patlaması (CC0 Free Pixel Effects), kedi zıplar.

### Diğer

- **Oyun kapalıyken kazanç:** dönüşte `saniyelik üretim × geçen süre × 0,5` (2026-12-18'e kadar tam üretimdi), en fazla 8 saat; 60 saniyeden uzun aradan sonra "Sen yokken kediler X mırladı" penceresi.
- **Kayıt:** cihazda (Capacitor Preferences; tarayıcıda localStorage), 10 saniyede bir ve uygulama arka plana geçince. Kayıt şemasında sürüm numarası bulunur.
- **Sayı biçimi:** 1.2K, 3.4M, 5.6B, 7.8T. 1.0'daki değerler JavaScript sayılarının sınırına yaklaşmaz; büyük sayı kütüphanesi gerekmez.
- **Dil:** İngilizce ve Türkçe; cihaz diline göre açılır, ayarlardan değiştirilebilir. Tüm metinler tek bir çeviri dosyasında.
- **Ses:** dokunmada kısa miyav/mırlama, satın almada tık sesi (CC0 kaynaklardan); ayarlardan kapatılabilir.
- **Ayarlar:** ses, dil, kaydı sıfırla (onaylı).

## Uzun oyun özellikleri (2026-12-14)

Ayrıntılı tasarım: `docs/superpowers/specs/2026-12-14-uzun-oyun-design.md`; öğrenme notu: `ogrenme/08-uzun-oyun.md`.

- **Prestij "Kedileri Sahiplendir":** altın pati = `floor(∛(ömür boyu kazanç / 1e9))`, çarpan `1 + 0,3 × √pati` üretim ve dokunuşa (2026-12-18'e kadar doğrusal +%10/pati). Albüm, başarımlar, günlük seri, ayarlar kalır.
- **İçerik:** 2 yeni mekân (Çatı Katı 1e13, Kedi Oteli 1e15; Kafe eşiği 2e8), 7 eşya, 4 yeni cins (Kedi Sepeti'nden), eşya başına 4 kademe ×2 geliştirme.
- **24 başarım:** her biri +%2 üretim. **Albüm bonusu:** nadirliğe göre cins bonusu (bkz. "Kedi ödülleri").
- **Günlük ödül:** 7 günlük seri, 7. gün altın pati; gün atlanırsa seri 1'e döner, aynı gün/geri alınmış saat ödül vermez.
- **Altın kedi + Kedi Coşkusu:** dokununca 30 sn üretim ×5; çevrimdışı kazanca sayılmaz.
- **Kayıt v2:** v1 kayıtlar kayıpsız taşınır.
- **Denge (simülasyon):** ilk sahiplendirme ~17.4 saat, Çatı ~97.6 saat, Otel ~199.6 saat.
- **Piksel arayüz:** Jersey 15 yazı tipi, çerçeveli paneller, piksel ikonlar.

## Eşya görünümleri (2026-12-14)

Ayrıntılı tasarım: `docs/superpowers/specs/2026-12-14-esya-gorunumleri-design.md`; öğrenme notu: `ogrenme/10-esya-gorunumleri.md`.

- **Her eşya 5 görünümlü:** kademe 0 (mevcut çizim, değişmez) + `-t1` … `-t4` (15 eşya × 4 = 60 yeni PNG, `tools/build_assets.py` ile üretilir). Tema: 1 dolgunluk/detay, 2 renk ve kenar zenginliği, 3 altın/özel süs, 4 parıltı/taç.
- **Görünüm durumdan türer:** sahne, mağaza satırı ve geliştirme kartı `state.upgrades` değerinden `itemArt(id, kademe)` ile doğru görseli seçer; ekonomi, fiyat, eşik ve kayıt şeması değişmedi.
- **Ayak izi kuralı:** kademe görselinin alt kenarı ve yatay merkezi kademe 0 ile aynı hizada; en çok +4 px geniş/yüksek. Oturma yüzeyleri (tırmalama oyuncağı, kedi ağacı) aynı yükseklikte kalır.
- **Kutlama:** geliştirme alınca eşyada altın parıltı, 3 px'lik tam piksel zıplama ve "{eşya} ★{n}" bildirimi (eşya görseliyle).
- **Hata toleransı:** kademe görseli yüklenemezse sahne, mağaza, kart ve bildirim kademe 0 görseline düşer; konsolda tek uyarı, oyun açılır.

## Mekân eşyaları (2026-12-14)

Ayrıntılı tasarım: `docs/superpowers/specs/2026-12-14-mekan-esyalari-design.md`; öğrenme notu: `ogrenme/11-mekan-esyalari.md`.

- **Her mekânın kendi eşyaları:** mekân v'de, önceki mekânların her eşyasının ayrı adlı, ayrı çizimli bir sürümü var (`bowl_bahce` = Toprak Kase, `bowl_otel` = Gümüş Kase…). Mekân başına eşya: 3 / 6 / 9 / 12 / 15 (toplam 45).
- **Taşınınca yenileme:** önceki mekânların eşyaları ve geliştirmeleri 0'lanır, harcananın %100'ü geri verilir (kazanç sayılmaz: eşikler ve altın pati etkilenmez). Taşınma penceresi geri gelen mırlamayı söyler.
- **Yalnızca güncel mekânın eşyaları** alınır ve geliştirilir; mağaza güncel mekânı ve sonraki mekânın kendi 3 eşyasını (kilitli) gösterir.
- **Fiyat ve verim:** yenilenmiş eşyalar, önceki mekânın en ucuz kendi eşyası ile bu mekânınki arasında geometrik fiyat dizisinde; verim kök eşya ile mekânın en ucuz eşyası arasında karışım (`RENEW_BLEND = 0.55`, `RENEW_EFF = 0.95`).
- **Kayıt v3:** eski kayıtta (bahçe ve sonrası) eşyalar yüklemede bir kez yenilenir ve oyuncuya bir kez söylenir.
- **"Her eşyadan bir tane" başarımı:** Kedi Otelinin 15 eşyasının hepsinden en az bir tane.

## Teknik

- Vite + düz JavaScript (ES modülleri) + HTML canvas (sahne) + HTML/CSS (arayüz).
- Oyun mantığı (ekonomi, kayıt, offline hesap) çizimden ayrı, test edilebilir modüllerde; birim testleri Vitest ile.
- Capacitor ile Android ve iOS projeleri. Hedef: Android 8+, iOS 15+.
- Proje: `/Volumes/Storage/Claude/cokobik-games/oyunlar/meowtown`, git deposu.
- Asset lisansları `assets/LISANSLAR.md` içinde kayıtlı.

## Aşamalar

1. **Tarayıcıda oynanabilir oyun** (bu belgenin ilk planı yalnızca bunu kapsar).
2. iOS: Xcode kurulumu, iPhone 17 Pro Max'te çalıştırma.
3. Android: Android Studio kurulumu, emülatörde çalıştırma.
4. Mağaza: geliştirici hesapları, ikon, ekran görüntüleri, mağaza metinleri (EN/TR), gizlilik politikası, Google kapalı test (12 kişi, 14 gün), TestFlight.
5. Yayın 1.0.
6. 1.1: ödüllü reklam (AdMob), gizlilik izinleri, güncelleme yayını.

## Kullanıcının verdiği kararlar

Kedi teması; mağaza hedefi; öğrenme amacı; Capacitor; ilk sürüm reklamsız, reklam 1.1'de; ücretsiz CC0 paket + tamamlama; Pet Cats Pack; pixel art tarzı; mekân denemesi onaylandı; yukarıdaki oyun tasarımı onaylandı.

## Eşya taşıma (2026-12-15)
- **Taşıma:** Sahnede bir eşyanın üstüne 0,5 sn basılı tutunca eşya 3 piksel kalkar, titrer, altına gölge düşer; parmakla sürüklenir. Kısa dokunuş eskisi gibi mırlama verir (eşya üstünde parmak kalkınca). Parmak 4 CSS pikselden fazla kayarsa basış iptal olur.
- **Zemin:** Eşyanın tabanı mekânın zemin bandına (`venues.json` → `floor`: duvarın bittiği satırdan yolun başladığı satıra; sokak 173–246, bahçe 174–230, kafe 172–246, çatı 173–232, otel 173–246) ve sahnenin içine sıkıştırılır (`src/core/placements.js`). Duvara konamaz.
- **Kayıt:** `state.placements[mekân][eşya] = {x, y}`. Kayıt sürümü değişmedi; bozuk girişler yüklemede atılır. Sahiplendirme düzeni silmez. Ayarlarda "Eşya yerlerini sıfırla" bulunulan mekânı varsayılana döndürür.
- **Etkileşimler:** Her yetişkin kedi 20–40 sn'de bir sahip olunan rastgele bir eşyaya gider (`interactionFor`, `src/scene/layout.js`): kase → yanında yemek; kutu/sandık/çuval/hediye → üstüne çıkıp oturur; minder, puf, salıncak → üstünde uyur; yumak → gerinip miyavlar, yumak 6–10 px yuvarlanır ve yeni yeri kaydedilir; tırmalama, kedi ağacı, kafedeki kedi evi → tırmanır; kedi evi → önünde yalanır; diğerleri → yanında oturur ya da miyavlar.
- **Oturma yüzeyi:** Görselden hesaplanır: orta yarı sütunların üst sınırı ortancası ile dolu genişliğin %60'a ulaştığı ilk satırdan aşağıdaki (`seatRow`).
- Taşınan ya da tutulan eşyayı kullanan kedi bırakıp dolaşmaya döner; üstündeki kedi aşağı atlar.
- **Dolaşma alanı:** Kediler yürüme alanının üstünden yolun başladığı satıra (`floor.maxY`) kadar dolaşır (`walkZone`).

## Mekânı satın alma (2026-12-15)
- Kazanç artık kendiliğinden taşımaz. Eşyalar listesinde sevgi elinin altındaki satırdan sıradaki mekân satın alınır (`moveVenue`, `src/core/progress.js`).
- Fiyatlar (`VENUE_PRICES`) eski eşiklerin yarısı: bahçe 25K, kafe 100M, çatı 5T, otel 500T. Tam eşik fiyatında biriktirme, taşınmadan 2 dk sonra üretimi taşınma öncesinin %43'üne düşürüyordu (kural ≥ %50); yarı fiyatta en kötü %59, otel 105 saat.
- Taşınınca: eski eşyalar yenilenir (harcanan geri), +1 bedava sepet, taşınma penceresi.

## Anlık dokunuş mırlaması (2026-12-15)
- HUD'da pasif üretimin altında "dokunuş: +X / sn": son 1,5 sn'deki dokunuş mırlaması saniyeye çevrilir (`src/core/tapRate.js`); dokunmayınca gizlenir.

## Kedi ödülleri (2026-12-17)
Ayrıntılı tasarım: `docs/superpowers/specs/2026-12-17-kedi-odulleri-design.md`; öğrenme notu: `ogrenme/13-kedi-odulleri.md`.
- **Cins bonusu:** yaygın +%3, nadir +%6, epik +%15, efsane +%35; her ★ cinsin bonusunu %20 büyütür (5★ = ×2). Cinsler toplanır: `1 + Σ`. Eski +%1/cins ve +%0,5/★ kalktı. Tek kaynak: `src/core/perks.js`.
- **Özellikler** (nadir ve üstü): Siyam dokunuş ×2, Sfenks yoldan geçen ×3, Çikolata sepet %15 ucuz, Rus Mavisi garanti 7. sepette, Duman coşku +15 sn, Lila her 3. altın kedi bedava sepet, Gece çevrimdışı +4 saat, Bulut coşku ×7, İnci mekânlar %20 ucuz, Altın altın kedi 2 kat sık, Kraliyet altın pati bonusu ×1,5 (`1 + 0,45 × √pati`).
- **Görünürlük:** açılışta "+%6 üretim" ve "★ yetenek" satırı; albüm kartlarında bonus ve yetenek, kilitli kartta bonus ve "? özel yetenek".
- **Denge:** Otel ~117 → ~60 saat, ilk sahiplendirme ~10,5 saat; test aralıkları genişletildi.

## Yeni kedi çizimleri (2026-12-17)
Öğrenme notu: `ogrenme/14-yeni-kedi-cizimleri.md`.
- **Paket:** girlypixels "2D Pixel Cat Sprites" (satın alındı). 32×32 kareler, 16 kedi, 19 animasyon. Lisans yeniden dağıtımı yasakladığı için kaynak `assets-src/girlypixels-cats/` git dışında; ayrıntı `assets/LISANSLAR.md`.
- **Eşleme:** oyundaki 9 animasyon → paket klasörü: idle→Idle, sit→Sitting, lick→Groom_paw, lay→Laying_down, sleep→Sleeping, stretch→Getting_up, meow→Sitting_head_turn, walk→Walking, eat→Crouch (`tools/build_assets.py` `ANIM_FILES`).
- **Cinsler:** sarman, siyah (smokin), tekir, kızıl (renk), siyam, krem, beyaz, sfenks (renk), çikolata (Mekong), rus mavisi, duman (renk), lila (renk), altın (renk), gece (büyücü), bulut (melek), kraliyet (kelebek), inci (renk). Kullanılmayanlar: kahverengi tekir, turuncu benekli, iskelet — ileride yeni cins olabilir.
- **Boyut:** paket karesi oyunun 50×50 karesine (x=10, ayak y=32) yerleşir; sahne, albüm ve sepet kodu değişmedi. Yetişkin kedi eskisinin ~1,5 katı. Kare sayısı cinse göre değişebildiği için sahne kare sayısını şerit genişliğinden okur.
- **Atıf:** Ayarlar'ın altında "Emeği geçenler" satırı.
- **Keskinlik:** sahne tuvali ekran çözünürlüğünde çizilir (sahne pikseli başına `round(ölçek × devicePixelRatio)` cihaz pikseli, en çok 12); yavrular gibi küçültülen kediler piksel kaybetmez. Sepet açılışında kedi 1× çizilir (48'lik sahneye sığar).

## Yoldan geçenler (2026-12-17)
- panhandler "Animated walking people" (ücretsiz, kısıtlamasız): 10 yaya, 64×64 kare, 8 karelik yürüyüş. Kodla çizilen 8 yayanın yerini aldı.
- Sahnede ¾ boy (48 px) çizilir; tuval ekran çözünürlüğünde olduğu için piksel kaybı yok. Adım hızı: 5 kare/sn, yürüyüş 22 px/sn (ayak kaymasın diye adım uzunluğundan hesaplandı).
- Poşetli yaya artık elinde sepet taşıyan kişi (`010.png`); dokununca kedilere mama atar.

## Yoldan geçen köpekler (2026-12-18)
- Benvictus "Pixel Dogs" (ücretsiz, ticari kullanım serbest, atıflı): 8 renk köpek, 64×48 kare, 8 karelik yürüyüş. Kodla çizilen 3 köpeğin yerini aldı.
- Sahnede ¾ boy; adım 12 kare/sn, yürüyüş 22 px/sn (yayalarla aynı hızda, ayak kaymaz).
- Yeniden dağıtım izni açık olmadığından kediler gibi gizli repoda (`npm run assets:push`).

## İnceleme düzeltmeleri (2026-12-18)
- **Arka plan:** kayıt `lastSeen`'i şimdiye çekmez; onu oyun döngüsü ve `resume` ilerletir. Gizli sekmedeki aralıklı kayıt artık "sen yokken" süresini silmez. Ekran açıkken döngü 5 sn'den uzun durursa (cihaz uykusu) kaçan süre "sen yokken" sayılır.
- **Sayılar:** T'den sonra Qa, Qi, Sx, Sp, Oc, No, Dc; 1e36 ve üstü bilimsel.
- Yoldan geçen ödülü coşkudan etkilenmez (dokunuş, günlük ödül ve çevrimdışı gibi). Kayıttaki tanınmayan cinsler yüklemede atılır.

## Oynanış iyileştirmeleri (2026-12-18)
Oyuncu gözüyle test (iPhone 17 Pro Max ve 360×640 Android boyu) sonrası:
- **İlk açılış:** hiç dokunmamış oyuncuya sahnede "Kedilere dokun" ipucu; günlük ödül yepyeni oyuncuya ilk 10 dokunuştan sonra gelir.
- **Mağaza sırası:** sıradaki mekân satırı eşyaların altında; küçük ekranda ilk alınabilir eşya (mama kabı) hemen görünür.
- **Boyutlar:** 0★ cins kedisi %70 (eskiden %50), altın kedi %85, köpek 0,6 boy (yürüyüş 18 px/sn).
- **Albüm rozeti:** bedava sepet yokken ücretli sepete para yetiyorsa "!".
- **Bildirim:** aynı anda en çok 2.
- **Etiketler:** "Sv." → "Seviye"; İngilizce koloni tekil ("1 cat").
- **Dolu mekân:** önündeki eşyanın kutusu kedinin kutusunun %25'inden fazlasını örtüyorsa kedi, eşyaların üstüne %45 saydam silüet olarak yeniden çizilir (yavrular dahil). Panel açıkken sahnenin yalnızca zemin çizgisi–y≈200 arası görünür; eşyalar bu yüzden bu şeritte kalır, kalabalık kaçınılmaz. Otelde çeşme ile spa ayrıldı.
- **Toplu alım:** eşya satırlarının üstünde ×1 / ×10 / En çok kipi (yalnızca arayüzde, kayda yazılmaz). Toplam fiyat geometrik dizi toplamı (`bulkCost`); ya hepsi ya hiçbiri; her 10. alımdaki yavru yine doğar. Düğmede "×N fiyat".
- **Dokunuş kalpleri:** en çok 6, koyu dış çizgili, kademeli saydamlık (tam → yarım), kafanın üstünden 22 px/sn tam piksel adımla yükselir. "+N" yazıları ±14 px yana kayar, en çok 6.
- **Mekân penceresi:** resim mekânın duvarını gösteren kesit (sahne y 80–192, 2× tam piksel); açılınca kalp patlaması.
- **Coşku:** sahne kenarında kademeli atan altın parıltı (`body.frenzy`), sahnenin her yerinde altın ışıltılar.

## Claude'un kararları (değiştirilebilir)

- Eşya listesi, fiyatlar, üretim değerleri, mekân eşikleri, Kedi Sepeti oranları ve fiyatı, 8 saatlik offline sınırı.
- Ses efektleri ve ayarlar ekranı 1.0'a dahil.
- Vite + düz JS + canvas; Vitest; dikey sahne çözünürlüğü.

## Yapana kalanlar

Animasyon zamanlamaları, kedilerin sahnede dolaşma davranışı, arayüz detayları, eşya çizimlerinin ayrıntısı, ses dosyası seçimi.

## Yayın ve test cihazları (kullanıcı kararı)

- **Kişisel adla yayın.** Google Play kişisel hesabı: kimlik doğrulama + yayından önce en az 12 test kullanıcısıyla 14 günlük kapalı test zorunlu. Test kullanıcılarının Android telefonu olmalı; liste aşama 4'ten önce hazırlanmaya başlanmalı. Apple: bireysel geliştirici hesabı, mağazada kullanıcının adı görünür.
- **Test cihazı: yalnızca iPhone 17 Pro Max.** iOS gerçek cihazda test edilir. Android için fiziksel cihaz yok: Android Studio emülatörü kullanılır; gerçek cihaz testi kapalı test kullanıcılarının geri bildirimiyle sağlanır. Bu yüzden aşama 2 ve 3'ün sırası değişir: önce **iOS (iPhone)**, sonra Android (emülatör).
- Arayüz, iPhone 17 Pro Max ekranına (Dynamic Island, güvenli alanlar) ve küçük Android ekranlarına göre uyarlanmalı.

### Dokunuş ve panel

- **Kediyi sevmek:** kedi yalnızca doğrudan üstüne dokununca (çizim kutusu ±17×26 px) sevilme animasyonu ve kalp verir; boş yere dokunuş yalnızca mırlama verir, kediler kendi akışında devam eder.
- **Panel:** tutamaktan tutup sürükleyince panel parmağı izler, bırakınca 30 px'den fazla aşağı ise kapanır, yukarı ise açılır; dokunuş aç/kapa yapar. Açık sekmeye yeniden dokununca panel kapanır.

### iPhone uygulaması (Capacitor 9)

- `npm run ios`: web'i derler (test paneli olmadan), `ios/` projesine kopyalar ve Xcode'u açar. Lisanslı görseller derlemeye girer ama `ios/App/App/public` git'e girmez.
- Paket kimliği `work.cokobik.meowtown` (2026-12-18, App Store öncesi; eskisi help.berkin.kedioyunu), adı "Meowtown"; yalnızca iPhone, yalnızca dikey; açık renk durum çubuğu; şifreleme beyanı yok (`ITSAppUsesNonExemptEncryption = false`).
- **Kayıt:** uygulamada asıl kayıt Capacitor Preferences'te (iOS'un silebildiği WebView depolamasında değil). Açılışta `storage.init()` oradan okur; her kayıt ikisine yazılır. Uygulama arka plana geçince de kaydedilir.
- **Titreşim:** kediyi sevmek hafif, satın alma orta, altın kedi ve yeni mekân "başarı" titreşimi (yalnızca uygulamada).
- **Uygulama simgesi:** şeftali zemin, arkada büyük pembe kalp, önde bize bakan sarman (47×47 piksel, tam sayı büyütme). `npm run assets` üretir: iOS `AppIcon` (1024), web `apple-touch-icon.png` (180) ve `favicon.png` (94). Lisanslı kediden türediği için git'e girmez; web için gizli repoya gider.
- **Açılış ekranı:** koyu mor (`#2b2340`) zemin, ortada simgedeki kalp ve sarman (128×140 pt, 4 kat piksel). iOS `LaunchScreen.storyboard` ve web `#loading` aynı resmi aynı yerde gösterir, açılış kesintisiz görünür. Yükleme ekranı en az 1,6 sn görünür, sonra 0,45 sn'de kademeli kaybolur (otomatik testlerde beklemez). Resimler `npm run assets` ile üretilir, git'e girmez.
- **Diller:** Türkçe, İngilizce, İspanyolca, Almanca, Fransızca, Portekizce, İtalyanca (`src/i18n/*.json`, hepsi aynı 299 anahtar ve aynı yer tutucular; birim testi denetler). Cihaz dili desteklenen bir dilse o seçilir, değilse İngilizce. Ayarlarda 3 sütunlu dil ızgarası. Yazı tipi (Jersey 15) yalnızca Latin alfabesini kapsar: Rusça, Japonca, Korece, Çince için ayrı piksel yazı tipi gerekir. iOS `CFBundleLocalizations` 7 dili listeler.
- **Oyunun adı: Meowtown** (2026-12-18). Mağazada "Meowtown: Cat Clicker" (ad + arama kelimesi), ana ekranda "Meowtown". App Store'da aynı adlı uygulama yoktu; App Store Connect'te geliştirici hesabı açılınca hemen kaydedilecek. Marka tescili araştırılmadı.
- **Yayıncı:** bireysel Apple Developer hesabı (mağazada yasal ad görünür; Apple bireysel hesapta farklı yayıncı adına izin vermez). Marka **Çokobik Games**: yükleme ekranının altında, Ayarlar'ın en altında ("Meowtown v1.0.0 · © 2026 Çokobik Games", sürüm package.json'dan), sitenin `author` bilgisinde; App Store Connect telif satırı "2026 Çokobik Games". İleride şirket kurulursa uygulama devriyle şirket hesabına taşınabilir.

## Dönüş bildirimi ve iCloud kayıt eşitleme (2026-12-18)
- **Bildirim:** oyun arka plana geçince, sen yokken kazancın dolduğu ana (8 saat, Gece ile 12) yerel bildirim kurulur; oyuna dönünce silinir. İzin ilk taşınmadan sonra önce oyun içi pencereyle sorulur; Ayarlar'da aç/kapa (yalnızca uygulamada).
- **iCloud:** kayıt telefona (Preferences) ek olarak iCloud anahtar-değer deposuna da yazılır (en çok dakikada bir, arka plana geçerken hemen). Eklenti: `ios/App/App/CapacitorView.swift` içindeki `CloudSavePlugin`. Açılışta `chooseSave`: telefonda kayıt yoksa/hiç oynanmamışsa iCloud kaydı sormadan yüklenir; iCloud kaydı daha ilerideyse (toplam kazanç) oyuncuya sorulur.
- **Ücretli Apple hesabı onaylanınca yapılacak:** Xcode → App hedefi → Signing & Capabilities → + Capability → iCloud → "Key-value storage" işaretle. Bu olmadan depo yalnızca cihazda kalır (hata vermez).

## Kedi sesleri ve müzik: geri alındı (2026-12-18)
- CC0 kedi kayıtları ve lofi müzik (#23) denendi, kalitesi beğenilmedi, kaldırıldı. Yalnızca Web Audio ile üretilen arayüz sesleri kaldı.
- Denenen adaylar (hepsi OpenGameArt CC0): Cat Purr & Meow (Kerzoven), Kitten Mew, Baby Animals, Meow (IgnasD), LabChirp meow; müzik: lofi compilation, LofiLoop, Dimly Lit, Apple Cider, Cozy Puzzle Title, Snow Theme. Sonraki deneme: ücretli, profesyonel paket.

## Zindan çizimleri (2026-12-18)
- Düşmanlar: Kenney "Tiny Creatures" (CC0, https://opengameart.org/content/tiny-creatures), kaynak kareler `assets-src/kenney-tiny-creatures/` (fare 143, yarasa 139/140, kuzgun 137/138, köpek = kurt 24/25). `python3 scripts/dungeon-art.py` → `public/assets/dungeon/` (16×16 iki kareli şerit + bölüm arka planları, kodla çizilen tuğla/zemin). Eşya simgeleri (tasma, pençelik, zil) aynı betikte elle çizilir: `item-*.png`.

## Zindan modu (2026-12-18)
- Bahçe'ye taşınınca açılır (Zindan sekmesi, ilk girişe dek "!" rozeti). Tasarım: `docs/superpowers/specs/2026-12-18-zindan-design.md`; mantık `src/core/dungeon.js`, arayüz `src/ui/dungeon.js`.
- **Zindan 2 (2026-12-18, `docs/superpowers/specs/2026-12-18-zindan2-design.md`):** tur tur dövüş (düşman niyetini gösterir; Pençe / Kaçın / Miyav-şok / cins yeteneği; Otomatik), seviye 1–50 + deneyim (eğit = mırlamayla +1 seviye), ekipman (tasma ❤, pençelik 🗡, zil ✦; çanta 30, boz → mırlama), 7 yetenek 17 cinse dağıtılmış, gücün kaynakları kedi kartında. Zindan 1 kaydındaki eğitim L → seviye 1+L.
- 5 bölüm × 10 kat, patron: bedava sepet + tasma (+%5 mırlama, kalıcı) + kesin eşya. Enerji 3, 2 saatte bir. Kayıpta ganimetin yarısı. Derin bölüm ganimeti ×(1+0,25·bölüm). Sahiplendirmede açık koşu kapanır. Denge (otomatik oyunla): eğitimsiz Sarman bodrumu ~16 koşuda bitirir; son bölüm için iyi kedi + seviye + eşya gerekir.
- v1'de yok: enerji bildirimi (bildirim izni metni "başka bir şey göndermeyiz" diyor).

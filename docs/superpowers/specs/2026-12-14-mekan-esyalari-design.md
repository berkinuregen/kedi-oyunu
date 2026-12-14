# Mekân eşyaları — her mekânda önceki eşyaların kendi sürümü

## Niyet
Bugün sokakta alınan mama kabı, karton kutu ve yün yumağı bahçeye geçince sahneden kayboluyor. Mağazada kalıp üretmeye devam etseler de birkaç mekân sonra önemsizleşiyorlar. Oyuncu emek verdiği eşyaları her yeni mekânda da görmek istiyor. Bu eşyalar orada sıfırdan ama gelişmiş bir hâlde başlamalı, yeniden almaya değmeli.

## Kullanıcının kararları
- **Taşınınca gerçek sıfırlama (A):** Yeni mekâna geçince önceki mekânların eşyaları ve geliştirmeleri sıfırlanır, üretimleri biter.
- **Her mekân için ayrı eşyalar:** Her mekânda, önceki mekânların her eşyasının o mekâna özgü bir sürümü bulunur. Bu sürüm ayrı bir eşyadır, kendi kimliği vardır.
- **Ayrı ad ve ayrı çizim (A):** Her yeni eşyanın kendi adı (TR + EN), kendi açıklaması ve mekânın havasına uygun kendi çizimi olur. Ayrıca mevcut 15 eşya gibi 4 geliştirme görünümü (★1–★4) de vardır.

## Hedefler
- Mekân başına eşya sayısı: sokak 3, bahçe 6, kafe 9, çatı 12, otel 15. Toplam 15 + 30 = 45 eşya.
- Taşınma anında önceki mekânın bütün eşyaları (o mekânın kendi eşyaları ve sürümleri) 0'lanır. Bunlara bu turda harcanan mırlamanın tamamı (adetler + geliştirmeler) geri verilir. Taşınma kayıp gibi hissettirmez, bütçe yeni mekânın eşyalarına gider.
- Yeni mekânda oyuncu önceki eşyaların gelişmiş sürümlerini 0'dan alır. Bu sürümler sahnede yerlerinde çizilir, geliştirildikçe ★1–★4 görünümüne geçer.
- Taşınma penceresi (bugünkü "taşındın" modalı) eşyaların yenilendiğini ve geri verilen mırlamayı söyler.

## Hedef olmayanlar
- Mekân eşikleri (50K / 200M / 1e13 / 1e15 tur kazancı) değişmez.
- Geliştirme sistemi (10/25/50/100 adet, ×2) değişmez. Yeni eşyalara da aynen uygulanır.
- Kedi Sepeti, cinsler, yavrular, altın pati ve sahiplendirme mantığı değişmez. Sahiplendirme yeni eşyaları da 0'lar.
- Eski mekâna geri dönmek yok.

## Anti-hedefler
- **Sahne karmaşası:** Otelde 15 eşya, yaklaşık 112 piksel genişliğindeki sahnede kedileri örtmemeli, iç içe geçmemeli. Kalabalık ama okunur olmalı.
- **Stil kopukluğu:** Yeni çizimler mevcut kodla çizilen piksel paletinin ailesinden olmalı.
- **Önemsiz eşyalar:** Yenilenen sürümler mekânın kendi eşyalarının yanında alınmaya değmeli. Onları gölgede bırakacak kadar güçlü de olmamalı.
- **Kayıp hissi:** Taşınınca üretim belirgin biçimde düşmemeli. Geri ödeme bunu karşılar, denge testiyle doğrulanır.
- Mevcut kayıtların bozulması.

## Kısıtlar
- Eşyalar `src/data/items.js` içinde. Her yeni eşyanın `id`, `venue`, `baseCost`, `pps` değerlerine ek olarak kökenini gösteren `base` alanı (ör. `bowl`) olur. Kimlik biçimi `bowl_bahce` gibidir.
- Çizimler `tools/build_assets.py` içinde Pillow ile üretilir: `public/assets/items/{id}.png` ve `{id}-t1.png` … `-t4.png`. Toplam 30 × 5 = 150 PNG. `npm run assets` testleri geçmelidir. Ayak izi kuralı (alt kenar/merkez aynı, en çok +4 px) ve oturma yüzeyi kuralı yeni eşyalara da uygulanır.
- Sahne yerleşimi `build_assets.py` içindeki mekân düzeninde (`itemSlots`) tanımlanır ve `src/data/venues.json` dosyasına yazılır. Sahne kod tarafında her mekânın bütün eşyalarını çizer (`src/scene/scene.js`).
- Geri ödeme `earn()` üzerinden yapılmaz. Tur kazancına (`totalEarned`) ve ömür boyu kazanca sayılmaz, yoksa mekân eşikleri ve altın pati şişer.
- Kayıt sürümü 3'e çıkar. Sürüm 1–2 kayıtları yüklenince: oyuncu bahçe ya da sonrasındaysa önceki mekânların eşyalarına taşınma kuralı bir kez uygulanır (geri ödeme + 0'lama) ve bir kez bilgi gösterilir. Yeni eşyalar 0 adetle eklenir.
- Mevcut denge testleri (`tests/balance.test.js`) geçmeye devam eder: bahçe 10–25 dk, kafe 120–300 dk, ilk sahiplendirme 6–20 saat, otel 100–250 saat. Simülasyon botu yeni eşyaları ve geri ödemeyi bilir.
- Yalnızca güncel mekânın eşyaları alınabilir ve geliştirilebilir. Bugün `isVenueOpen` geçmiş mekânları da açık sayıyor; eşya alma (`canBuyItem`) ve geliştirme listesi (`availableUpgrades`) için kural `item.venue === state.venue` olur.
- Taşınma kuralı `checkUnlocks` mekânı ilerlettiği her yerde çalışır: canlı oyun, offline kazanç sonrası ve kayıt yükleme.
- İki mekân birden atlanırsa (eşikler aynı anda geçilirse) kural bir kez uygulanır: yeni mekândan önceki bütün eşyalar 0'lanır, toplam harcama geri verilir.

## Yaklaşımlar
1. **Aynı eşya, mekâna göre sürüm sayacı:** Eşya başına sürüm sayısı tutulur, fiyat ve üretim çarpanla büyür, görünüm ★ kademesinden gelir. Az iş, yeni çizim yok, ama mekânlar arasında yalnızca daha süslü aynı eşya görülür.
2. **Her mekân için ayrı eşyalar (seçilen):** 30 yeni eşya; ayrı ad, açıklama, çizim ve geliştirme görünümleri. Her mekân kendine özgü görünür. Bedeli 150 görsel, 60 çeviri satırı ve kayıt göçü. Kullanıcı mekâna özgü eşya istediği için bu seçildi.
   - Çizim kapsamında üç yol değerlendirildi: (A) ayrı çizim + 4 geliştirme görünümü, (B) ayrı ad + mevcut ★ görünümleri, (C) ayrı çizim + geliştirmeler yalnızca ışıltı/rozet. Kullanıcı **A**'yı seçti.

## Claude'un kararları (değiştirilebilir)
- **Adlar (TR):**

| Kök | Bahçe | Kafe | Çatı | Otel |
|---|---|---|---|---|
| Mama Kabı | Toprak Kase | Porselen Kase | Bakır Kase | Gümüş Kase |
| Karton Kutu | Ahşap Sandık | Kahve Çuvalı | Çatı Sandığı | Hediye Kutusu |
| Yün Yumağı | Çam Kozalağı | Kurdeleli Yumak | Uçurtma İpi | İpek Yumak |
| Minder | — | Kadife Puf | Güneş Minderi | Saten Yastık |
| Tırmalama | — | Halat Sütun | Baca Tırmığı | Mermer Sütun |
| Kedi Evi | — | Kitaplık Yuvası | Çatı Kulübesi | Köşk |
| Kedi Ağacı | — | — | Anten Kulesi | Kristal Ağaç |
| Tezgâh | — | — | Çatı Barı | Resepsiyon |
| Espresso | — | — | Termos | Çay Seti |
| Hamak | — | — | — | Kadife Salıncak |
| Tünel | — | — | — | Kadife Tünel |
| Teleskop | — | — | — | Pirinç Dürbün |

  EN adları ve iki dildeki kısa açıklamaları uygulayıcı yazar.
- **Güç/fiyat kuralı:** Mekân v'deki yenilenmiş eşyalar o mekânın kendi 3 eşyasından ucuzdur. Köken sırasını korurlar (kase < sandık < yumak < …). ~~Üretim/fiyat oranı aynı mekândaki kendi eşyalarınınkinden yüksek olmaz.~~ Uygulamada değişti (2026-12-15): bu kural kafe ve çatıya taşınınca üretimi %10'a düşürüyordu (anti-hedef "kayıp hissi"). Verim artık kök eşya ile mekânın en ucuz kendi eşyası arasında geometrik karışım: `RENEW_BLEND = 0.55`, `RENEW_EFF = 0.95`.
- **Geri ödeme:** Bu turda sıfırlanan eşyalara harcananın %100'ü (adet fiyatları toplamı `baseCost × 1.15^k` + alınmış geliştirme fiyatları).
- **Mağaza:** Yalnızca güncel mekânın eşyaları (3(v+1) satır) ve sonraki mekânın kendi 3 eşyası kilitli önizleme olarak gösterilir. Geçmiş mekânların sıfırlanmış eşyaları listeden çıkar.
- **Başarımlar:** "Her eşyadan bir tane" (`allItems`) artık imkânsız, çünkü eşyalar sıfırlanıyor. Bu başarım "Kedi Otelinde 15 eşyanın hepsinden en az bir tane" olarak yeniden tanımlanır; zaten kazananlarda kalır.
- **Kediler eşyalara oturur:** Yeni eşyalardan oturmaya uygun olanlar (sandık, puf, sütun, kulübe, ağaç gibi) oturma noktası olur. Hangilerinin olacağına uygulayıcı karar verir.
- **Geliştirme ortamındaki `?venue=` parametresi** taşınma kuralını uygular.

## Uygulayıcıya kalanlar
Sahne yerleşimi ve derinlik sırası, eşyaların piksel tasarımı, EN adları ve açıklamalar, kesin fiyat/üretim sayıları (kurallar ve denge testleri içinde), taşınma penceresindeki metin.

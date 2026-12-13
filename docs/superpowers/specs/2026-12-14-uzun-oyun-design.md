# Uzun oyun: prestij, yeni içerik, kısa hedefler, altın kedi — tasarım

## Neden

Oyun şu an ~15 dakikada Arka Bahçe'yi, ~2 saatte Kafe'yi açıyor; sonra alınacak bir şey kalmıyor.
Hedef: oyuncuyu haftalarca geri getirmek. Mağazada ilgi çekmesi (kullanıcının hedefi) için de bu şart:
idle oyunlarda puanı ve yorumu belirleyen şey ilk günden sonra da yapacak bir şey olması.

## Hedefler

- İlk tur: Bahçe 10–25 dk, Kafe 2–5 saat, ilk sahiplendirme (≥1 altın pati) 6–20 saat üretimle.
- Tüm mekânlar (Kedi Oteli) ~100–250 saatlik üretimle; günde ~9 saat (8 saat çevrimdışı sınırı + oyun) ile 2–4 hafta.
- Her birkaç dakikada alınabilecek yeni bir hedef (geliştirme, başarım, eşya).

## Hedef olmayanlar

- Reklam, uygulama içi satın alma, bulut kaydı, liderlik tablosu (v1.1 ve sonrası).
- Yeni sekme düzeni ya da tasarım dili değişikliği: mevcut 3 sekme ve piksel tarz korunur.

## Anti-hedefler

- Prestij zorunlu ya da cezalandırıcı hissettirmemeli: albüm, koloni, başarımlar ve ayarlar sıfırlanmaz.
- Üretim sayıları kontrolden çıkmamalı (Infinity/NaN): formatNumber ve kayıt doğrulaması büyük sayılarla test edilir.

## Yaklaşımlar

1. **Önerilen ve seçilen: prestij + içerik + kısa hedefler + altın kedi birlikte.** Prestij sonsuz tekrar,
   içerik her turu farklı, kısa hedefler dakikalık ritim, altın kedi ekrana bakma sebebi verir.
2. Sadece içerik eklemek: birkaç saat uzatır ama yine biter.
3. Sadece prestij: her tur aynı 3 mekânı tekrar etmek sıkıcı.

Yapım: plan + alt agentlar, sırayla (kullanıcının seçimi). Çizimler mantık işlerinden bağımsız ve paralel yapılabilir.

## Tasarım

### Üretim formülü

```
saniyelik üretim = Σ (adet × pps × kilometre_taşı × geliştirme)
                   × (1 + 0.10 × altın_pati)
                   × (1 + 0.02 × başarım_sayısı)
                   × koloni (mevcut: 1 + 0.02 × büyümüş + 0.01 × yavru)
                   × (1 + 0.01 × açılmış_cins)
                   × coşku (altın kedi: 30 sn ×5, yoksa 1)
dokunuş = 2^tapLevel × (1 + 0.10 × altın_pati) + üretimin %5'i
```

### A. Prestij: "Kedileri Sahiplendir"

- Altın pati toplamı: `floor(cbrt(ömür_boyu_kazanç / 1e9))`; sahiplendirmeyle alınan = toplam − önceden alınan.
  Ömür boyu kazanç turlar arası sıfırlanmaz (tekrar sahiplendirmeyle sömürü olmaz).
- Ayarlar'da değil, Eşyalar listesinin altında "Kedileri Sahiplendir" kartı (EN: "Rehome the Cats"): alınacak pati sayısını ve
  bonusu gösterir; 1 pati alınabilir olunca etkinleşir. Onay penceresi ne sıfırlanıp ne kaldığını yazar.
- Sıfırlananlar: mırlama, bu turun kazancı, eşyalar, geliştirmeler, sevgi seviyesi, mekân (sokak), yavrular.
- Kalanlar: altın pati, ömür boyu kazanç, albüm (cinsler), büyümüş kedi sayısı, başarımlar, günlük seri, ayarlar.
- Mekân/cins eşikleri bu turun kazancına göre çalışır.

### B. Yeni içerik

Mekân eşikleri (bu turun kazancı): Bahçe 5e4, **Kafe 2e8** (şu an 5e7), **Çatı Katı 1e13**, **Kedi Oteli 1e15** (ilk plan 1e17; başarım bonuslu çok turlu simülasyonda Otel 327 saatte açılıyordu, hedef 100–250).

| Eşya | Mekân | baseCost | pps |
|---|---|---|---|
| espresso (Espresso Makinesi) | kafe | 5.1e9 | 2.6e5 |
| hammock (Hamak) | cati | 7.5e10 | 1.6e6 |
| tunnel (Kedi Tüneli) | cati | 1.1e12 | 1e7 |
| telescope (Teleskop) | cati | 1.6e13 | 6.5e7 |
| suite (Kedi Süiti) | otel | 2.4e14 | 4.2e8 |
| spa (Kedi Spası) | otel | 3.6e15 | 2.8e9 |
| fountain (Su Çeşmesi) | otel | 5.5e16 | 1.9e10 |

- 4 yeni cins (mevcut recolor yöntemiyle): ikisi Çatı Katı'nda (mekân + hammock), ikisi Otel'de (mekân + suite).
- Yeni mekân çizimleri 112×320, mevcut tarzda, ön plan ve yürüyüş yolu (lane) dahil; eşyalar yer yuvalarıyla.
  Çatı Katı gece göğü ve çatılar; Kedi Oteli resepsiyon/lobi. Kedi ağacı gibi tünekler isteğe bağlı.

### C. Geliştirmeler

- Her eşya için 4 kademe: adet 10 / 25 / 50 / 100 olunca açılır; fiyat baseCost × 20 / 200 / 5000 / 1e5; her biri o eşyayı ×2.
- Eşyalar sekmesinin üstünde "Geliştirmeler" şeridi: açılmış ve alınmamış kademeler, ucuzdan pahalıya; en fazla 4 görünür.

### D. Başarımlar ve albüm bonusu

- ~24 başarım, her biri kalıcı +%2 üretim. Albüm sekmesinde cinslerin altında "Başarımlar" bölümü; kazanınca bildirim.
- Örnek kümeler: sevme sayısı (100, 1K, 10K); ilk eşya her türden; 50 ve 100 adet; her mekân; ilk yavru,
  5 ve 25 büyümüş kedi; ilk sahiplendirme, 10 ve 100 pati; poşetli yoldan geçene 10 dokunuş; 10 altın kedi; 7 günlük seri.
- Her açılmış cins +%1 üretim (albümde yazar).

### E. Günlük ödül

- Takvim günü değişince ilk açılışta pencere. Seri 1→7 döner: o anki üretimin 5/10/15/20/30/45/60 dakikası (en az 100);
  7. gün ayrıca +1 altın pati. Bir gün atlanırsa seri 1'e döner.
- Saat geri alınırsa (bugün < son ödül günü) ödül verilmez, seri korunur.

### F. Altın kedi

- Oyun açıkken 3–6 dakikada bir, ışıltılı altın bir kedi kenardan girip 12 sn dolaşır ve çıkar.
- Dokununca "Kedi Coşkusu": 30 sn üretim ×5; HUD'da geri sayım rozeti. Kaçırılırsa bir şey olmaz.
- Gelecekte (v1.1) ödüllü reklamın yeri: "reklam izle, coşku 2 kat uzun".

### Kayıt

- Şema v2: yeni alanlar (paws: alınmış altın pati, lifetimeEarned, upgrades, achievements, stats sayaçları,
  daily {lastDay, streak}, frenzyUntil). v1 kayıt yüklenince varsayılanlarla v2'ye taşınır; lifetimeEarned = totalEarned.
- Doğrulama: sayılar sonlu ve ≥0; bilinmeyen eşya/başarım kimlikleri atılır.

### Doğrulama

- Denge testi (vitest) çok turlu simülasyonla: yukarıdaki hedef aralıkları ve Kedi Oteli 100–250 üretim saati.
- e2e: sahiplendirme akışı, geliştirme alımı, başarım bildirimi, günlük ödül, altın kediye dokunma (debug kısayollarıyla).
- Test düğmeleri (geliştirme sürümü) yeni özellikler için: +pati, altın kedi çağır, günü ilerlet.

## Yapıcıya kalanlar

- UI ayrıntıları mevcut panel stiliyle; ikonlar piksel tarzda.
- Başarım listesinin tam metni (TR/EN) ve sırası.
- Yeni mekân ve eşya çizimlerinin ayrıntısı (tools/build_assets.py, mevcut yöntem).

## Ölçümler (simülasyon, saniyede 0.5 dokunuş, açgözlü alıcı, pati ≥ mevcudun yarısı olunca sahiplendirme)

İlk tur ~13 saat üretim (5 pati); Çatı Katı 7. turda (~2,8 gün üretim); Kedi Oteli 15. turda (~150 saat üretim).

# 02 – Idle oyun ekonomisi

**Ne yaptık?** Oyunun "para" kurallarını yazdık: `src/data/items.js` (eşya listesi) ve `src/core/economy.js` (hesaplar).

**Temel kurallar**
- **Üstel fiyat:** bir eşyanın fiyatı her alımda 1.15 katına çıkar (`taban × 1.15^adet`). Böylece aynı eşyayı sonsuza kadar almak verimsiz olur; oyuncu sıradaki pahalı eşyaya yönelir. 1.15 bu türün klasik değeri: ne çok yavaş ne çok hızlı.
- **Kilometre taşları:** bir eşyadan 25, 50, 100 adet olunca o eşyanın üretimi ikiye katlanır. Oyuncuya "biraz daha alayım" hedefi verir.
- **Sevgi eli:** dokunmayı güçlendirir. Dokunma ayrıca üretimin %5'ini de ekler; yoksa oyunun ilerisinde dokunmak anlamsızlaşırdı.

**Dengeyi tahminle değil simülasyonla kurduk.** `tests/balance.test.js`, saniyede 2 kez dokunan ve hep en verimli şeyi alan sanal bir oyuncuyu 0.1 saniyelik adımlarla oynatıyor. Sonuç: bahçe ~15. dakikada, kafe ~110. dakikada açılıyor (hedef: 8–20 dk ve 90–300 dk). Fiyatları değiştirirsen bu test sana dengenin bozulup bozulmadığını hemen söyler.

**Bir hata türünü baştan engelledik:** para tam bir alımlıkken butona art arda basılırsa yalnızca bir alım yapılır, bakiye asla eksiye düşmez (testi var).

**Kendin dene:** `src/data/items.js` içinde mama kabının fiyatını 15'ten 50'ye çıkar, `npm test` çalıştır, denge testinin ne dediğine bak, sonra geri al.

## Eklenti: geliştirmeler ve çarpanlar (Görev 3)

**Geliştirme (upgrade) nedir?** Bir eşyadan 10, 25, 50 ve 100 adet alınca, o eşya için "×2" satın alabilirsin (`src/core/upgrades.js`). Fiyatı eşyanın ilk fiyatının 20, 200, 5000 ve 100 000 katıdır. Kilometre taşı (25/50/100 adet) otomatik gelir ve bedava; geliştirme ise para harcatır. Böylece oyuncunun her birkaç dakikada "şunu alayım" diyeceği yeni bir hedef olur.

**Çarpanlar çarpılır, toplanmaz.** Toplam üretim = eşyaların üretimi × altın pati × başarımlar × cinsler × koloni × coşku. Hepsi birbirini katladığı için küçük bir bonus bile her şeyi büyütür; `globalMultiplier` bu "eşyadan bağımsız" kısmı tek yerde toplar. Dokunuş altın pati çarpanından yararlanır ama coşkudan yararlanmaz.

**Çevrimdışı kazançta coşku yok.** 30 saniyelik ×5 coşku, kapalı geçen saatlere uygulansaydı bedava para olurdu; bu yüzden `offlineEarnings` `productionPerSec(state, { frenzy: false })` çağırır.

**Dengeyi yine simülasyon söylüyor.** Denge testi artık geliştirme de alıyor: bahçe ~15. dakikada, kafe ~139. dakikada açılıyor (hedef 10–25 dk ve 120–300 dk). Kafe eşiğini 5e7'den 2e8'e çıkardık; geliştirmeler olmasaydı çok daha uzun sürerdi.

## Eklenti: prestij, yani "Kedileri Sahiplendir" (Görev 4)

**Prestij nedir?** Idle oyunlarda bir noktadan sonra para birikmesi yavaşlar. Prestij, oyuncunun isteyerek her şeyi sıfırlayıp baştan başlamasıdır; karşılığında kalıcı bir ödül alır. Bizde ödül "altın pati": her pati, üretimi (ve dokunuşu) kalıcı olarak %10 artırır. Böylece ikinci tur ilkinden hızlı geçer ve oyuncu yeni mekânlara ulaşır.

**Neden küp kök?** Altın pati sayısı `floor(∛(ömür boyu kazanç / 1e9))`. Kazanç 8 katına çıkınca pati yalnızca 2 katına çıkar. Yani para arttıkça her yeni pati daha zor kazanılır; bonus sonsuza kadar patlamaz, ama beklemek de boşa gitmez. Düz (doğrusal) formül olsaydı oyuncu tek turda sınırsız bonus alırdı.

**Neden "ömür boyu kazanç"?** Bu turun kazancı sahiplendirmede sıfırlanır; ama pati formülü hiç sıfırlanmayan `lifetimeEarned` sayısına bakar ve zaten alınmış patiyi çıkarır. Böylece hemen ardından tekrar sahiplendirerek bedava pati almak mümkün olmaz (testi var).

**Neyi sıfırlayıp neyi tutacağız?** Sıfırlanan: mırlama, eşyalar, geliştirmeler, sevgi eli, mekân, yavrular. Kalan: pati, albüm, büyümüş kediler, başarımlar, günlük seri, ayarlar. Oyuncunun "emeği" (koleksiyon) kaybolmaz, yalnızca ilerleme baştan başlar.

**Denge notu:** Çok turlu simülasyon (`tests/balance.test.js`) ilk sahiplendirmeyi ~20. saatte, Kedi Oteli'ni ise hedeflenen 100–250 saat yerine ~408 saatte veriyor. Sabitleri sessizce değiştirmedik; bu fark sonradan başarım bonusu ve eşik ayarıyla kapatıldı (aşağıda, Görev 5).

## Eklenti: başarımlar, yani kısa hedefler (Görev 5)

**Başarım nedir?** "100 kez dokun", "ilk yavruyu doğur", "7 gün üst üste gir" gibi küçük hedeflerdir. Oyuncuya her birkaç dakikada ulaşılabilir bir şey gösterir; idle oyunda bekleme sıkıcı olmasın diye. Bizde 24 tane var ve her biri kalıcı +%2 üretim verir, yani hedef sadece rozet değil, gerçekten işe yarar.

**Nasıl çalışır?** Her başarım `{ id, test(state) }` çiftidir: `test` durumu okuyup "kazanıldı mı?" diye doğru ya da yanlış söyler. `checkAchievements` hepsine bakar, yeni kazanılanları listeye ekler. Zaten listede olan bir daha verilmez. Kontrol oyunun tek bir yerinden (`unlocks`) yapılır; dokunuş, alım, sahiplendirme gibi her işlem sayaçları (`stats`) artırıp oraya uğrar. Böylece sonradan eklenen günlük ödül ve altın kedi yalnızca sayaç artırmak zorunda kalır.

**Kayıt güvenliği.** Kayıtta bilinmeyen bir başarım kimliği görülürse sessizce atılır; eski ya da bozuk kayıt oyunu çökertmez.

**Denge de güncellendi.** Başarım bonusu eklenince çok turlu simülasyona da ekledik (simüle edilen oyuncu 14 kadar başarım kazanıyor). Kedi Oteli yine de ~327 saatte açılıyordu (hedef 100–250); eşiği 1e17'den 1e15'e indirince ~200 saate düştü.

# 07 – Test: oyunun çalıştığını nasıl biliyoruz?

İki tür test var:

1. **Birim testleri** (`npm test`, Vitest, ~50 test, <1 sn): oyunun kurallarını tek tek kontrol eder. Fiyat formülü, kayıt/yükleme, bozuk kayıt, saat hilesi, kilit açılışları, çeviri anahtarları ve **denge simülasyonu**. Her kod değişikliğinden sonra çalıştır.
2. **Uçtan uca testler** (`npm run test:e2e`, Playwright, 10 test, ~6 sn): gerçek bir tarayıcı açar, oyunu bir insan gibi oynar. İki ekranda (iPhone boyutu Türkçe, küçük Android boyutu İngilizce): sayfa hatasız açılıyor mu, kediye dokununca sayaç artıyor mu, kap alınıyor ve sayfa yenilenince duruyor mu, bahçe açılınca pencere çıkıyor mu, hiçbir yazı ya da buton taşıyor mu. Ekran görüntüleri `docs/ekranlar/` klasörüne kaydediliyor; mağaza görselleri için de başlangıç noktası olacaklar.

**Hata ayıklama kısayolu** (yalnızca `npm run dev` ile): `http://localhost:5173/?debug=1&purrs=1e6` → 1 milyon mırlamayla başlar; `&venue=kafe` → kafeye kadar açar. Saatlerce oynamadan ileri seviyeleri denemek için.

**Testler sayesinde bulduğumuz bir hata:** hata ayıklama kısayolu mekânı ekran hazır olmadan açıyordu ve "taşındın" penceresi hiç çıkmıyordu. Uçtan uca test yakaladı, düzelttik.

## Günlük ödül ve seri (Görev 6)

**Fikir:** Oyuna her gün gelene küçük bir hediye verilir. Üst üste gelirsen seri uzar (1→7. gün), ödül büyür; 7. gün ekstra bir altın pati de var (kayıtta `bonusPaws` ile ayrı sayılır; yoksa oyuncunun zaten kazandığı bekleyen patinin yerine geçer). Bir gün gelmezsen seri 1'e döner.

**"Gün" nedir?** Saat 00:00'da değişen *yerel* takvim günü. Bunun için tarihi `YYYY-MM-DD` yazısına çeviriyoruz (`dayKey`). UTC değil yerel gün kullanıyoruz; yoksa Türkiye'de gece 03:00'te "gün değişir". Saat dilimi farkını (`getTimezoneOffset`) çıkarıp tarihi o kaydırılmış saatten okuyoruz.

**Kural üç soruya iner:** Son ödül günüyle bugün arasında kaç gün var? 0 ya da eksi (aynı gün ya da saat geri alınmış) → ödül yok, seri aynen kalır; 1 → seri +1 (7'den sonra 1); fazlası → seri 1. Bu yüzden telefonun saatini geri alıp tekrar ödül almak mümkün değil.

**Test ve hile düğmesi:** Takvimi beklemeden denemek için ayarlarda "günü ilerlet" var (yalnızca geliştirme sürümü): son ödül gününü 1 gün geriye çeker, böylece oyun "yarın oldu" sanır. E2e testlerinde günlük pencere diğer testleri bölmesin diye `window.__skipDaily` bayrağıyla kapatılıyor.

## Altın kedi ve Kedi Coşkusu (Görev 7)

**Fikir:** Birkaç dakikada bir sahneye altın tonlu bir kedi gelir, 12 saniye dolaşır ve gider. Dokunursan 30 saniye boyunca üretim ×5 olur ("Kedi Coşkusu"); ekranda geri sayımlı bir rozet görünür. Oyuncu için küçük bir "yakaladım!" anı.

**Neden önemli?** Bu "dokun, ödül al" kalıbı ileride **ödüllü reklam** için hazır bir yer: altın kediye dokununca "reklam izle, coşku 2 katı sürsün" gibi bir seçenek eklenebilir. Şimdilik tamamen bedava.

**Çevrimdışıyken coşku neden sayılmıyor?** Coşku 30 saniye sürer ama çevrimdışı kazanç saatlerce hesaplanır. Coşkuyu hesaba katsaydık, kapanmadan önce kedi yakalayıp uygulamayı kapatan herkes saatlerce ×5 alırdı. Bu yüzden `offlineEarnings` coşkusuz üretimle hesaplar (`{ frenzy: false }`), testle sabitlendi.

**Coşku saati:** Süre gerçek saate değil oyunun kendi saatine (`lastSeen`) bağlı; `tick` her karede onu ilerletir. Yani 30 saniye gerçekten oynanan 30 saniyedir.

**Altın renk nasıl yapıldı?** Yeni çizim yok: mevcut bir kedi sprite'ının her pikselinin parlaklığına bakıp koyudan açığa bir altın rampasından renk veriyoruz (bir kez, ekran dışı canvas'ta). Alfa aynı kaldığı için kenarlar keskin kalır.

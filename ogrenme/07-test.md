# 07 – Test: oyunun çalıştığını nasıl biliyoruz?

İki tür test var:

1. **Birim testleri** (`npm test`, Vitest, ~50 test, <1 sn): oyunun kurallarını tek tek kontrol eder. Fiyat formülü, kayıt/yükleme, bozuk kayıt, saat hilesi, kilit açılışları, çeviri anahtarları ve **denge simülasyonu**. Her kod değişikliğinden sonra çalıştır.
2. **Uçtan uca testler** (`npm run test:e2e`, Playwright, 10 test, ~6 sn): gerçek bir tarayıcı açar, oyunu bir insan gibi oynar. İki ekranda (iPhone boyutu Türkçe, küçük Android boyutu İngilizce): sayfa hatasız açılıyor mu, kediye dokununca sayaç artıyor mu, kap alınıyor ve sayfa yenilenince duruyor mu, bahçe açılınca pencere çıkıyor mu, hiçbir yazı ya da buton taşıyor mu. Ekran görüntüleri `docs/ekranlar/` klasörüne kaydediliyor; mağaza görselleri için de başlangıç noktası olacaklar.

**Hata ayıklama kısayolu** (yalnızca `npm run dev` ile): `http://localhost:5173/?debug=1&purrs=1e6` → 1 milyon mırlamayla başlar; `&venue=kafe` → kafeye kadar açar. Saatlerce oynamadan ileri seviyeleri denemek için.

**Testler sayesinde bulduğumuz bir hata:** hata ayıklama kısayolu mekânı ekran hazır olmadan açıyordu ve "taşındın" penceresi hiç çıkmıyordu. Uçtan uca test yakaladı, düzelttik.

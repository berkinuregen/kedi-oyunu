# 01 – Proje kurulumu

**Ne yaptık?** Boş bir klasörü bir web oyunu projesine çevirdik.

- `git init` → klasör artık bir **git deposu**. Her önemli adımda bir "commit" (kayıt noktası) alıyoruz; bir şey bozulursa geri dönebiliriz. Çalışmayı `asama1-tarayici-oyunu` adlı ayrı bir **dalda** yapıyoruz; ana dal (`main`) temiz kalıyor.
- `npm init` → `package.json` oluştu. Projenin kimlik kartı: adı, kullandığı kütüphaneler, komutları.
- `npm i -D vite vitest` → iki geliştirme aracı kurduk:
  - **Vite**: geliştirirken oyunu tarayıcıda anında gösteren sunucu; yayın için dosyaları paketler.
  - **Vitest**: otomatik testleri çalıştırır.
- Komutlar (`package.json` → `scripts`):
  - `npm run dev` → oyunu tarayıcıda aç (değişiklikler anında görünür)
  - `npm test` → bütün testleri çalıştır
  - `npm run build` → yayına hazır sürümü `dist/` klasörüne üret (Capacitor bunu telefona koyacak)

**İlk kod: sayı biçimi.** Idle oyunlarda sayılar milyarlara çıkar; `formatNumber` 1234'ü `1.2K`, 3 400 000'u `3.4M` gösterir.

**Test önce yazılır (TDD).** Önce "ne olmalı" testini yazdık (`tests/format.test.js`), çalıştırdık ve **kırmızı** (başarısız) gördük; sonra kodu yazıp **yeşile** çevirdik. Böylece testin gerçekten bir şeyi ölçtüğünden emin oluyoruz.

**Kendin dene:** terminalde proje klasöründe `npm test` yaz.

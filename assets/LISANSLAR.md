# Asset lisansları

Oyunda CC0 (kamu malı), bizim ürettiğimiz ya da satın alınıp lisansı oyunda kullanıma izin veren görseller/sesler kullanılır.

**Satın alınan kedi paketi repoya girmez.** girlypixels lisansı paketin yeniden dağıtılmasını yasaklıyor; repo herkese açık olduğu için `assets-src/girlypixels-cats/` `.gitignore`'da. Paket yalnızca bu bilgisayarda, `npm run assets` onu okur. Derlenen kedi görselleri (`public/assets/cats/`, `public/favicon.png`) de repoya girmez: `npm run assets:push` ile gizli `berkinuregen/kedi-oyunu-assets` reposuna gönderilir, GitHub Pages yayını onları oradan salt-okunur anahtarla (`ASSETS_DEPLOY_KEY`) çeker. Köpekler (Benvictus) de aynı yoldan gider: `assets-src/pixel-dogs/` ve `public/assets/dogs/` gizli. **Kediler ya da köpekler değişince: `npm run assets && npm run assets:push`, sonra commit/push.**

| Asset | Kaynak | Lisans | Nasıl kullanıldı |
|---|---|---|---|
| 2D Pixel Cat Sprites (16 kedi, 19 animasyon) – girlypixels | https://girlypixels.itch.io/animated-cat-sprites | Satın alındı (2026-12-17). Ticari kullanım ve değiştirme serbest; yeniden dağıtım/satış yasak; yapay zekâ eğitiminde kullanılamaz. Atıf: Ayarlar'daki "Emeği geçenler" satırı | 17 cinsin kedileri: 12'si doğrudan, 5'i renk değiştirilerek (`src/data/breeds.json`) |
| Animated walking people (10 yaya, 8 karelik yürüyüş) – panhandler | https://panhandler.itch.io/animated-walking-people | "No restrictions, it's yours" (`assets-src/walking-people/LICENSE.txt`) | Yoldan geçenler; doğrudan, sahnede ¾ boy. Sepetli kişi mama atar |
| Pixel Dogs (Remastered, 12 renk) – Benvictus | https://benvictus.itch.io/pixel-dogs | Ücretsiz ("ne istersen öde", 2026-12-18 indirildi). Yazar sayfada ticari kullanıma izin veriyor, bağış yapılmadıysa atıf istiyor; yeniden dağıtım için açık izin yok → ham paket (`assets-src/pixel-dogs/`) yalnızca bu bilgisayarda, derlenmiş köpekler (`public/assets/dogs/`) kedilerle aynı gizli repoda. Atıf: Ayarlar'daki "Emeği geçenler" satırı | Yoldan geçen köpekler: 8 renk, yürüyüş satırı, sahnede ¾ boy |
| Pet Cats Pack (6 kedi) – Luiz Melo | https://luizmelo.itch.io/pet-cat-pack | CC0 1.0 (`assets-src/pet-cats-pack/License.txt`) | 2026-12-17'ye kadar kedilerdi; artık kullanılmıyor, CC0 yedek olarak duruyor |
| Mekân arka planları, eşyalar, mama kabı | Bu proje (`tools/build_assets.py`) | Bizim | Kodla çizilen pixel art (yoldan geçenler ve köpekler 2026-12-17/18'e kadar bizimdi) |
| Ses efektleri (dokunma, satın alma, kilit açılışı, miyav) | Bu proje (`src/audio.js`) | Bizim | Web Audio ile anında üretiliyor; ses dosyası yok |
| Site ikonu (`public/favicon.png`) | girlypixels paketinden türetildi | Satın alınan lisans | Oturan sarman |
| Arayüz çerçeveleri, düğmeler, ikonlar (`public/assets/ui/`) | Bu proje (`tools/build_assets.py`) | Bizim | Kodla çizilen 9-dilim pixel art çerçeveler ve 7–10 piksellik ikonlar |
| Jersey 15 yazı tipi (`public/fonts/Jersey15-Regular.ttf`) – Sarah Cadigan-Fried, The Soft Type Project Authors | https://github.com/googlefonts/soft-type-jersey (Google Fonts deposundan: `ofl/jersey15`) | SIL Open Font License 1.1 – OFL (`public/fonts/OFL.txt`) | Bütün arayüz yazıları; dosya oyunla birlikte gelir, internetten yüklenmez |
| Free Pixel Effects (nadirlik ışık patlamaları) – cs5475 | https://store.godotengine.org/asset/cs5475/free-pixel-effects/ | CC0 1.0 (`assets-src/free-pixel-effects/LICENSE.txt`) | Kedi Sepeti açılışında nadirliğe göre patlama: `hit-spark-white-32`, `magic-ice-48`, `magic-arcane-48`, `magic-holy-48`, `explosion-gold-48`; ölçeksiz kopyalanır (`public/assets/fx/`) |
| Kedi Sepeti hasır sepeti, nadirlik çerçeveleri, yıldız ve sepet ikonları | Bu proje (`tools/build_assets.py`) | Bizim | Kodla çizilen 32×32 sepet şeridi (kapalı, 3 sallanma, açık) ve 9-dilim çerçeveler |

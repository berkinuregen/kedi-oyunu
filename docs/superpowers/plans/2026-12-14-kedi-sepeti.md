# Kedi Sepeti (gacha) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kedi cinslerini sabit açılma kurallarından alıp nadirliğe göre düşen, yıldızla büyüyen bir Kedi Sepeti çekilişine bağlamak.

**Architecture:** Saf çekirdek modül `src/core/basket.js` (havuz, oranlar, `rollBasket(state, rng)`, fiyat, yıldız, garanti, iade, bedava sepet). `game.js` tek giriş noktaları (`openBasket(kind)`), olaylar (`basket`), mevcut `unlocks()` başarım noktası. Sahne cins kedisini yıldıza göre ölçekler. UI: albümde sepet kartı, oranlar penceresi, açılış katmanı.

**Tech Stack:** Vite 8, düz JS ES modülleri, canvas, Vitest, Playwright, Python+Pillow (`tools/build_assets.py`).

**Spec:** `docs/superpowers/specs/2026-12-14-kedi-sepeti-design.md`

## Global Constraints

- Nadirlik ağırlıkları: yaygin 60, nadir 28, epik 10, efsane 2; havuzda cinsi olmayan nadirlik çıkarılıp yeniden normalize edilir.
- Cins → (nadirlik, havuz): sarman/siyah/tekir/kizil/krem yaygin sokak; beyaz yaygin bahce; siyam nadir sokak; sfenks, rusmavisi nadir bahce; cikolata, duman nadir kafe; lila epik bahce; gece, bulut epik cati; inci epik otel; altin efsane kafe; kraliyet efsane otel.
- Havuz = turdaki mekâna kadar (dahil) mekânların cinsleri; sahiplendirmede sokağa döner.
- Garanti: `pity` 9 iken açılan sepet, havuzda sahip olunmayan cins varsa yeni cins verir; yeni cins çıkınca `pity` 0, değilse +1.
- Yıldız: tekrar çıkan sahip olunan cins +1 yıldız, en fazla 5; üretim çarpanına `(1 + 0.005 × toplam yıldız)`; 5★ tekrar çıkarsa o anki sepet fiyatı kadar mırlama iadesi (n değişmez).
- Fiyat: `max(100, 20 × coşkusuz üretim/sn) × 1.15^n` (simülasyonla ayarlandı), n = turdaki ücretli açılış; sabitler denge simülasyonuyla ayarlanabilir ama spec hedefleri korunur.
- Bedava sepet: turda yeni mekâna ilk ulaşınca +1; günlük 7. gün +1; her 5. altın kedi dokunuşunda +1; eski kayıt ilk yüklemede bir kerelik +3.
- Sahne ölçeği: cins kedisi `0.5 + 0.1 × yıldız`; `legacyAdult` listesindeki cinsler tam boy.
- Kayıt: v2 içinde isteğe bağlı `stars {}`, `basket {paid, free, pity}`, `legacyAdult []`, `stats.baskets`; eksik → varsayılan; geçersiz → diğer alanlar gibi reddedilir; şema sürümü artmaz.
- Kullanıcıya görünen her metin TR ve EN. Test düğmeleri ve `window.__kedi` yalnızca DEV.
- Grafikler: ışık patlamaları `assets-src/free-pixel-effects/` (CC0, cs5475) — yaygin `hit-sparks/hit-spark-white-32`, nadir `magic/magic-ice-48`, epik `magic/magic-arcane-48`, efsane `magic/magic-holy-48` (+ `explosions/explosion-gold-48`); sepet ve nadirlik çerçeveleri `tools/build_assets.py` ile çizilir.
- Yorumlar ve test adları Türkçe; her görev `ogrenme/` notuna kısa bir bölüm ekler.

## Review Focus

1. Çekilişte gösterilen oran ile gerçek oran aynı: oranlar penceresi `basketOdds(state)` çıktısını gösterir; 100 000 seed'li çekilişte frekanslar ±%1 içinde.
2. Eski kayıt: açılmış cinsler kaybolmaz, tam boy kalır (`legacyAdult`), bir kerelik 3 bedava sepet yalnızca bir kez verilir (yeniden yüklemede tekrar verilmez).
3. Sahiplendirme: cinsler, yıldızlar, `pity`, biriken bedava sepetler korunur; `basket.paid` 0'a, havuz sokağa döner.
4. Para yetmezken ya da hızlı çift dokunuşta sepet iki kez açılmaz / mırlama eksiye düşmez.
5. Havuzdaki tüm cinsler 5★ iken açılış yalnızca iade verir; sonsuz döngü ya da NaN yok.

---

### Task 1: Çekirdek çekiliş mantığı ve kayıt

**Files:**
- Create: `src/core/basket.js`, `tests/basket.test.js`
- Modify: `src/data/breeds.json` (rarity, pool; `unlock` kalkar), `src/core/progress.js` (cins açma kalkar, mekân kalır), `src/core/state.js`, `src/core/economy.js`, `src/core/achievements.js`, `src/core/daily.js`, `src/core/prestige.js`, `src/game.js`, `tests/balance.test.js`, ilgili mevcut testler

**Interfaces:**
- Produces: `RARITIES` (`['yaygin','nadir','epik','efsane']`), `RARITY_WEIGHTS`, `basketPool(state) → breedId[]`, `basketOdds(state) → {rarity: oran}` (toplam 1), `basketPrice(state) → number`, `rollBasket(state, rng) → {breed, rarity, isNew, stars, refund}` (state'i değiştirmez), `applyRoll(state, roll)`; `game.openBasket('paid'|'free') → roll | null` (yetersiz mırlama/bedava yoksa null; emit `'basket'`), `game.grantFreeBaskets(n)`; state alanları Global Constraints'teki gibi; `stats.baskets`.
- Consumes: `productionPerSec(state,{frenzy:false})`, `VENUES`, `game.unlocks()`.

- [ ] **Step 1: Failing tests** — `tests/basket.test.js`: havuz mekâna göre (sokak 6 cins: sarman, siyah, tekir, kizil, krem, siyam; otel 17); oranlar normalize (sokakta epik/efsane 0, yaygin 60/88, nadir 28/88); seed'li 100 000 çekilişte nadirlik frekansı ±%1; garanti (pity 9 + sahip olunmayan cins varken hep yeni); tekrar → yıldız, 5★ → iade = fiyat; fiyat formülü ve `n` artışı yalnızca ücretli; bedava sepet `n` artırmaz; yetersiz mırlamada null ve state değişmez; tüm havuz 5★ → yalnızca iade.
- [ ] **Step 2:** `npx vitest run tests/basket.test.js` → FAIL (modül yok).
- [ ] **Step 3:** `basket.js` + breeds.json alanları; progress.js cins açmayı bırakır (mekân açılışı aynen); economy çarpanına yıldız; state yeni alanlar + eski kayıt göçü (`legacyAdult = eski breeds`, bir kerelik `basket.free += 3`, işaret alanı ile tekrar verilmez); prestige.adopt `basket.paid = 0`; bedava sepet kancaları (mekân ilk ulaşma `unlocks()` içinde, `claimDaily` 7. gün, `golden` her 5.); başarımlar `legend1` (efsane cins), `baskets10` (`stats.baskets >= 10`), TR/EN adları.
- [ ] **Step 4:** Denge simülasyonu (`tests/balance.test.js`): sim oyuncu gelirinin ~%10'unu sepete ayırır; ilk sepet ≤ 2 dk; ilk turda kafeye varmadan sokak+bahçe havuzunun çoğu (≥ 7/10 cins); mevcut süre hedefleri (ilk sahiplendirme 6–20 sa, Otel 100–250 sa) yeşil. Gerekirse yalnızca fiyat sabitlerini ayarla.
- [ ] **Step 5:** `npx vitest run` → hepsi PASS (eski cins-açma testleri yeni kurala göre güncellenir).
- [ ] **Step 6:** Commit.

### Task 2: Görseller — sepet, efektler, nadirlik çerçeveleri

**Files:**
- Modify: `tools/build_assets.py`, `tools/test_build_assets.py`, `assets/LISANSLAR.md`
- Create (üretilen): `public/assets/basket/basket.png` (kapalı, 3 sallanma, açık; tek şerit), `public/assets/fx/{yaygin,nadir,epik,efsane}.png` (+ `gold-sparkle.png`) ve kare bilgisi `public/assets/fx/manifest.json`, `public/assets/ui/frame-{yaygin,nadir,epik,efsane}.png`, `public/assets/ui/icon-star.png`, `public/assets/ui/icon-basket.png`

**Interfaces:**
- Produces: yukarıdaki dosya yolları; fx manifest `{rarity: {file, frameW, frameH, frames}}`.

- [ ] **Step 1:** `test_build_assets.py`'ye: dosyalar var, boyutlar ve kare sayıları manifestle tutarlı, sepet şeridi 5 kare.
- [ ] **Step 2:** `npm run assets` → FAIL.
- [ ] **Step 3:** CC0 efektleri `assets-src/free-pixel-effects/`ten kopyala/ölçeksiz kullan; sepeti mevcut eşya tarzında çiz (hasır doku, kurdele, kapak); çerçeve ve ikonları mevcut 9-dilim üretimine ekle; LISANSLAR.md satırı (Free Pixel Effects — cs5475 — CC0 1.0 — kaynak URL).
- [ ] **Step 4:** `npm run assets` → PASS; üretilen sepet ve efektlerin büyütülmüş önizlemesine bak.
- [ ] **Step 5:** Commit.

### Task 3: Sahne — yavru başlar, yıldızla büyür

**Files:**
- Modify: `src/scene/scene.js`, `src/scene/layout.js` (gerekirse), `tests/` (ölçek fonksiyonu için birim test)

**Interfaces:**
- Consumes: `state.stars`, `state.legacyAdult`, `'basket'` olayı.
- Produces: `breedScale(state, breed) → number` (`src/core/basket.js` ya da `layout.js`; 0.5 + 0.1×yıldız, legacyAdult → 1); sahnede `scene.celebrateGrow(breed)` (puf + kalp).

- [ ] **Step 1:** Birim test `breedScale` (0★ 0.5, 3★ 0.8, 5★ 1, legacyAdult 1).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula; cins kedileri çizimde, dokunma isabet kutusunda ve tünekte bu ölçeği kullanır; yeni cins sahneye yavru olarak katılır; yıldız artınca büyüme efekti.
- [ ] **Step 4:** `npx vitest run` + `npx playwright test` PASS; DEV ile 0★ ve 5★ kedinin ekran görüntüsüne bak.
- [ ] **Step 5:** Commit.

### Task 4: Arayüz — sepet kartı, oranlar, açılış ekranı, albüm

**Files:**
- Create: `src/ui/basket.js`
- Modify: `src/ui/album.js`, `src/main.js`, `src/style.css`, `src/i18n/tr.json`, `src/i18n/en.json`, `src/ui/settings.js` (DEV "+5 bedava sepet"), `src/audio.js` (nadirlik jingle), `tests/e2e/play.spec.js`

**Interfaces:**
- Consumes: `game.openBasket`, `basketOdds`, `basketPrice`, `basketPool`, Task 2 dosyaları, Task 3 `celebrateGrow`.

- [ ] **Step 1:** e2e (önce): DEV bedava sepet ver → "Bedava aç" → açılış katmanı görünür → dokununca kapanır → albümde yeni kart renkli; oranlar penceresindeki yüzdeler `basketOdds` ile aynı; mırlama yetmezken ücretli düğme devre dışı; hızlı çift dokunuş tek açılış.
- [ ] **Step 2:** FAIL. **Step 3:** Albüm üstünde Kedi Sepeti kartı (görsel, fiyat düğmesi, "Bedava aç (N)", "Oranlar", garanti sayacı); açılış katmanı (sallanma → açılma → nadirlik efekti → kedi idle animasyonu, ad, nadirlik, "YENİ!" / "Büyüdü! ★N" / "+N mırlama"; efsanede ekran parlaması; dokununca atla); albüm ızgarası nadirlik çerçevesi, yıldızlar, boy aşaması (Yavru/Genç/Yetişkin), sahip olunmayan cins siluet + havuz durumu; eski "yeni cins" bildirimi kalkar; jingle'lar; TR/EN.
- [ ] **Step 4:** `npx vitest run` + `npx playwright test` PASS; 390×844 ve 360×640'ta sepet kartı, oranlar, her nadirlikte açılış ekranının görüntüsüne bak.
- [ ] **Step 5:** Commit.

### Task 5: Öğrenme notu ve son kontrol

**Files:**
- Create: `ogrenme/09-kedi-sepeti.md`
- Modify: `docs/tasarim.md`, `docs/ekranlar/*` (yeniden üret)

- [ ] **Step 1:** Not: gacha nedir, ağırlıklı rastgele seçim, normalize etme, garanti (pity), oranları gösterme zorunluluğu (mağaza kuralları), seed'li rastgelelikle test.
- [ ] **Step 2:** `docs/tasarim.md`'ye kısa özet; ekran görüntülerini yeni arayüzle üret.
- [ ] **Step 3:** `npx vitest run`, `npx playwright test`, `npm run build` → hepsi PASS.
- [ ] **Step 4:** Commit.

# Eşya Görünümleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her eşya geliştirme kademesi (0–4) arttıkça sahnede ve mağazada gözle görülür biçimde güzelleşir; geliştirme alınınca parıltı + zıplama + bildirim.

**Architecture:** Çizimler `tools/build_assets.py` içinde Pillow ile üretilir (`items/{id}-t{1..4}.png`). JS tarafında tek bir yol yardımcısı (`itemArt(id, tier)`) hem sahne yükleyicisi hem mağaza tarafından kullanılır. Sahne kademe başına görseli `state.upgrades` üzerinden seçer; `game.buyUpgrade` yeni bir `upgrade` olayı yayar, `main.js` bunu sahne kutlamasına ve bildirime bağlar.

**Tech Stack:** Vite 8, düz JS ES modülleri, canvas, Vitest, Playwright, Python 3 + Pillow.

**Spec:** docs/superpowers/specs/2026-12-14-esya-gorunumleri-design.md

## Global Constraints

- Ekonomi, fiyatlar, kademe eşikleri (10/25/50/100), kayıt şeması değişmez.
- Dosyalar: `public/assets/items/{id}.png` (kademe 0, piksel piksel değişmez) + `public/assets/items/{id}-t1.png` … `-t4.png` — 15 eşya × 4 = 60 yeni dosya.
- Ayak izi: kademe görselinin alt kenarı ve yatay merkezi kademe 0 ile aynı hizada çizilir; genişlik en fazla kademe0 + 4 px, yükseklik en fazla kademe0 + 4 px.
- `scratcher` ve `cattree` için oturma yüzeyi yüksekliği değişmez (`PERCHES` dy değerleri: scratcher −33; cattree −47 ve −27).
- Her kademe bir öncekinden belirgin biçimde süslü; tema dili: 1 = dolgunluk/detay, 2 = renk/kenar zenginleşmesi, 3 = altın/özel süs, 4 = parıltı/taç gibi "efsane" dokunuş. Mevcut palet ailesi; kesintisiz tam piksel, bulanık ölçekleme yok.
- Bildirim metni TR "{eşya} ★{n}" / EN "{item} ★{n}"; her yeni metin TR+EN.
- Yorumlar ve test adları Türkçe. Commit mesajı sonu: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- e2e kendi vite sunucusunda 5180 portu, `--bypass-lock`; kullanıcının 5173 sunucusu asla durdurulmaz.

## Review Focus

1. Geliştirme almış eski kayıt yüklendiğinde sahne ve mağaza ilk karede doğru kademe görselini gösterir (kademe 0'dan zıplamaz, yanlış kutlama yok).
2. Sahiplendirmede (`upgrades` sıfırlanır) eşyalar kademe 0 görünümüne döner.
3. Kademe 4'teki eşya için geliştirme kartı yoktur; "sonraki" görseli istenmez, 404 isteği olmaz.
4. Kademe görseli daha büyük olduğunda üstteki kedi / komşu eşya ile çakışma ve tıklama alanı bozulmaz (hitTest kedilere göre, eşyalar etkilenmez).
5. Bir görsel yüklenemezse oyun açılmaya devam eder (kademe 0'a düşer), konsolda tek bir uyarı.

---

### Task 1: Kademe çizimleri (60 görsel)

**Files:**
- Modify: `tools/build_assets.py`
- Modify: `tools/test_build_assets.py`
- Create: `public/assets/items/{id}-t1.png` … `-t4.png` (üretilir)

**Interfaces:**
- Produces: `public/assets/items/{id}-t{n}.png`, n ∈ 1..4, 15 eşya için.

- [ ] **Step 1: Failing asset test.** `test_build_assets.py` her eşya için `-t1..-t4` var mı; her kademe görselinin genişliği ≤ t0+4, yüksekliği ≤ t0+4; her kademe bir öncekinden piksel olarak farklı; `bowl.png` vb. kademe-0 dosyalarının içeriği değişmedi (commit'teki hash ile karşılaştırma ya da `git show HEAD:` ile byte eşitliği).
- [ ] **Step 2:** `python3 -I tools/test_build_assets.py` → eksik dosya hatalarıyla FAIL.
- [ ] **Step 3:** `build_assets.py` içine `ITEM_TIERS = {id: [t1_fn, t2_fn, t3_fn, t4_fn]}` ekle; kaydetme döngüsü `{id}-t{n}.png` yazar. Kademe çizimleri kademe-0 fonksiyonunu temel alıp üstüne çizebilir (ortak tabanla tutarlılık). Kademe görseli kademe 0'dan büyükse alt-orta hizalı olacak şekilde tuvali genişlet (sahne `pos.x - w/2`, `pos.y - h` ile çiziyor).
- [ ] **Step 4:** `npm run assets` → PASS.
- [ ] **Step 5:** Bakış sayfası: 15 satır × 5 kademe, ×6 NEAREST, koyu zemin üzerinde tek PNG (`.superpowers/sdd/<plan>/task-1-screens/kademeler.png`); ayrıca sokak mekânı üzerine bowl/box/yarn kademe 4 yerleşimi. Gözle bak: her adım belirgin mi, stil tutarlı mı, taşma var mı.
- [ ] **Step 6:** Commit.

### Task 2: Sahne, mağaza, kutlama

**Files:**
- Modify: `src/data/items.js` (yardımcı), `src/scene/assets.js`, `src/scene/scene.js`, `src/game.js`, `src/ui/shop.js`, `src/main.js`, `src/i18n/*`, `src/style.css`
- Test: `tests/upgrades.test.js` veya `tests/game.test.js`, `tests/scene.test.js`, `tests/e2e/play.spec.js`

**Interfaces:**
- Consumes: Task 1 dosyaları.
- Produces: `itemArt(id: string, tier: number): string` → `items/{id}.png` (tier 0) | `items/{id}-t{tier}.png`; `loadAssets` sonucu `items[id]` artık 5 elemanlı dizi `[img0..img4]`; `game.on('upgrade', ({itemId, tier}) => …)`; `scene.celebrateUpgrade(itemId)`.

- [ ] **Step 1: Failing unit tests.** `itemArt('bowl', 0) === 'items/bowl.png'`, `itemArt('bowl', 3) === 'items/bowl-t3.png'`; `game.buyUpgrade('bowl')` başarılıysa tam bir kez `upgrade` olayı `{itemId:'bowl', tier:1}` yayar (yetersiz parada yaymaz); `upgradeRows` her satıra `tier` (alınacak) ekler — mevcut alan korunur.
- [ ] **Step 2:** `npx vitest run` → yeni testler FAIL.
- [ ] **Step 3:** Uygula:
  - `loadAssets`: her eşya için 5 görsel; bir kademe görseli yüklenemezse o kademe kademe-0 görseline düşer + tek `console.warn`.
  - Sahne çizimi: `assets.items[id][min(4, state.upgrades[id]||0)]`, alt-orta hizalı (mevcut formül).
  - `scene.celebrateUpgrade(itemId)`: eşya slotunda altın parıltı (mevcut puff/parçacık sistemi + isteğe bağlı `fx/gold-sparkle.png`) ve görselin ~300 ms süren tam-piksel zıplaması (yukarı 2–3 sahne px, sonra yerine).
  - `game.buyUpgrade`: mevcut `purchase` olayına ek olarak `emit('upgrade', {itemId, tier})`.
  - `main.js`: `upgrade` olayında `scene.celebrateUpgrade` + bildirim `upgrade.toast` (TR "{item} ★{n}", EN "{item} ★{n}") eşya ikonuyla; bildirim `later()` ile sepet açılışı sırasında ertelenir.
  - Mağaza: eşya satırı ikonu `itemArt(id, upgrades[id])`; geliştirme kartında şimdiki ikon → ok → sonraki kademe ikonu (`tier`), 28 px tam-piksel. Görünüm her `refreshUi`'de güncellenir (ikon `src` değişince).
- [ ] **Step 4:** e2e: (a) bowl'u 10 adede getir, geliştirmeyi al → sahne kutlaması tetiklendi (DEV kanca ya da toast), eşya satırı ikonu `bowl-t1.png`; (b) `upgrades: {bowl: 4}` olan kayıtla yükle → ikon `bowl-t4.png`, geliştirme kartı yok, ağda `-t5` isteği yok; (c) sahiplendir → ikon `bowl.png`.
- [ ] **Step 5:** `npx vitest run`, `npx playwright test`, `npm run build` → hepsi PASS.
- [ ] **Step 6:** 390×844 ekran görüntüleri: geliştirme kartı (şimdiki → sonraki), sahnede kademe 4 sokak, kutlama anı. Gözle bak.
- [ ] **Step 7:** Commit.

### Task 3: Not ve ekranlar

**Files:**
- Create: `ogrenme/10-esya-gorunumleri.md`
- Modify: `docs/tasarim.md`, `docs/ekranlar/*`

- [ ] **Step 1:** Öğrenme notu (sade Türkçe, yeni başlayana): görsel geri bildirim neden önemli, durumdan görünüm türetme (`upgrades` → görsel), sprite varyantları ve ayak izi kuralı, yükleme hatasında geri düşme.
- [ ] **Step 2:** `docs/tasarim.md`: kısa "Eşya görünümleri" bölümü.
- [ ] **Step 3:** Ekran görüntülerini yeniden üret, takip edilenleri commit'le.
- [ ] **Step 4:** `npx vitest run`, `npx playwright test`, `npm run build`, `npm run assets` → PASS.
- [ ] **Step 5:** Commit.

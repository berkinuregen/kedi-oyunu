# Eşya Taşıma Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sahnedeki eşyalar basılı tutup sürüklenerek yerleştirilir (mekân başına kaydedilir). Kediler 20–40 sn'de bir eşyalarla türlerine göre etkileşir.

**Architecture:** Konumlar `state.placements` alanında tutulur. `src/core/placements.js` saf fonksiyonlarla varsayılan yerleşimle birleştirir ve zemine sıkıştırır. Sahne her karede bu "etkin yerleşimi" kullanır; bugünkü `layout.itemSlots` okumaları buna bağlanır. Tutma/sürükleme `main.js`'teki dokunma işleyicisinde, sahnenin `hitItem`/`liftItem`/`dragItem`/`dropItem` yöntemleriyle yapılır. Etkileşimler `src/scene/layout.js`'teki saf tablolardan (`interactionFor`, `perchPoints` genişletmesi) ve `scene.js`'teki yeni kedi evrelerinden oluşur.

**Tech Stack:** Vite + düz JS, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-esya-tasima-design.md`

## Global Constraints
- Tutma: 500 ms basılı, parmak ≤ 4 CSS px kayar. Tutma başlarsa o basış mırlama vermez. Eşya dışındaki dokunuş bugünkü gibi `pointerdown`'da mırlama verir; eşya üstündeki kısa dokunuş `pointerup`'ta verir.
- Zemin bandı: taban `y ∈ [zone.minY − 10, zone.maxY + 6]`, `x ∈ [⌈w/2⌉, 112 − ⌈w/2⌉]` (venues.json koordinatı, w = kademe 0 genişliği).
- `state.placements[venue][itemId] = {x, y}` tam sayı; kayıt sürümü 3 kalır; geçersiz giriş atılır; sahiplendirme silmez.
- Etkileşim aralığı kedi başına 20–40 sn; yavrular etkileşmez; bir eşya aynı anda tek kedi.
- Ekonomi değişmez. Commit'ler `main`'e (kullanıcı onayı); mesaj sonu `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Hızlı ardışık dokunuşlar eşya üstünde: hiçbir eşya kalkmaz, her dokunuş bir kez mırlama verir (çift sayım yok). → Task 3 e2e.
2. Tutulan eşyanın üstünde oturan kedi: aşağı atlar, havada kalmaz. → Task 4 birim (perch `gone`).
3. Eşya ekran dışına/gökyüzüne sürüklenir: zemine sıkıştırılır. → Task 1 birim.
4. Bozuk `placements` kaydı (string, NaN, bilinmeyen eşya): oyun açılır, bozuk girişler atılır. → Task 1 birim.
5. Mekân değişince (taşınma) yeni mekânın kendi düzeni kullanılır, eskisi kayıtta kalır. → Task 1 birim.

---

### Task 1: Yerleşim verisi ve kayıt
**Files:** Create `src/core/placements.js`; Modify `src/core/state.js`, `src/core/prestige.js` (dokunma yok, doğrula), `tests/helpers.js`; Test `tests/placements.test.js`, `tests/state.test.js`.

**Interfaces (Produces):**
- `floorClamp(venue, w, {x, y}) => {x, y}` (tam sayı).
- `itemSlots(state, venue) => {[itemId]: {x, y}}`: varsayılan `VENUE_LAYOUT[venue].itemSlots` + `state.placements?.[venue]`.
- `placeItem(state, venue, itemId, pos, w) => {x, y}`: sıkıştırıp kaydeder.
- `resetPlacements(state, venue)`.
- `createState` → `placements: {}`; `deserialize` alanı doğrular (nesne değilse/sayı değilse giriş atılır, bilinmeyen mekân/eşya atılır), sürüm 3 kalır.

- [ ] Testler: varsayılan döner; kaydedilen konum varsayılanı ezer; gökyüzü (y=0) ve x=-50 sıkıştırılır; mekânlar ayrı; reset yalnız o mekânı siler; `adopt` sonrası placements korunur; deserialize bozuk değerleri atar, geçerliyi korur; kaydet→yükle aynı.
- [ ] Kırmızıyı gör → uygula → yeşil → commit "Eşya yerleşimi: kayıt ve zemin sınırı".

### Task 2: Sahne etkin yerleşimi kullanır
**Files:** Modify `src/scene/scene.js`, `src/scene/layout.js`; Test `tests/scene.test.js`.

**Interfaces:** Consumes `itemSlots`. Produces `itemAt(boxes, x, y) => itemId|null` (layout.js; `boxes`: `[{id, x0, y0, x1, y1, y}]`, en öndeki = en büyük taban y; kutu en az 10×10'a genişletilir). Scene: `hitItem(cssX, cssY) => itemId|null`, `liftItem(id)`, `dragItem(id, cssX, cssY) => {x, y}`, `dropItem(id) => {x, y}|null`, `cancelLift()`.

- [ ] `itemAt` testleri: üst üste iki kutuda öndeki; küçük eşya 10×10 genişletilmiş; boşlukta null.
- [ ] scene.js'te `VENUE_LAYOUT[..].itemSlots` okumalarının hepsi (çizim, perch y, puff, celebrateUpgrade, perchPoints girdisi) etkin yerleşime bağlanır; tutulan eşya 3 px yukarıda, ±1 px titrer, altında gölge.
- [ ] `npx vitest run` + `npx playwright test` yeşil → commit.

### Task 3: Basılı tut / sürükle / bırak (main.js) + ayar düğmesi
**Files:** Modify `src/main.js`, `src/ui/settings.js`, `src/i18n/*.json`, `src/game.js` (`moveItem(id, pos)`, `resetLayout()`); Test `tests/e2e/play.spec.js`, `tests/game.test.js`.

- [ ] game testleri: `moveItem` kaydeder ve sıkıştırır; `resetLayout` mekânı sıfırlar.
- [ ] e2e: (a) eşyaya 700 ms basılı tut + sürükle + bırak → eşyanın konumu değişti (`__kedi.game.state.placements`), mırlama artmadı; yeniden yüklemede konum aynı. (b) eşyaya 5 hızlı dokunuş → mırlama 5 dokunuş kadar arttı, placements boş. (c) Ayarlar → "Eşya yerlerini sıfırla" → placements[venue] boş.
- [ ] i18n: `settings.resetLayout` (TR "Eşya yerlerini sıfırla", EN "Reset item layout"); kısa ses `buy` yeniden kullanılır.
- [ ] Commit.

### Task 4: Kedi–eşya etkileşimleri
**Files:** Modify `src/scene/layout.js`, `src/scene/scene.js`; Test `tests/scene.test.js`.

**Interfaces:** `interactionFor(itemId) => {kind: 'perch'|'top'|'beside', anim, time:[min,max], nudge?:true}` spec tablosuna göre (kök `ITEM_BY_ID[id].base`). `perchPoints(layout, items, heights?)`: `heights` verilirse 'top' türleri için `{item, x: slot.x, y: slot.y − h + 3, anim, time}` noktaları ekler. Scene hook: `scene.onItemNudged = (id, pos) => {}`.

- [ ] Testler: tablo eşlemeleri (bowl_otel→beside eat; box_kafe→top sit; cushion→top lay; hammock_otel→top lay; yarn_bahce→beside nudge; scratcher→perch; cathouse→beside lick; telescope→beside); 'top' noktası yüksekliğe göre; heights yoksa bugünkü sonuç.
- [ ] scene.js: kedi başına `nextInteract` (20–40 sn); süre dolunca `chooseNext` boş bir etkileşim seçer: perch/top → mevcut tünek akışı (`perched` evresinde `anim`/`time` noktadan); beside → `toItem` (eşyanın yanına yürü, yüzü eşyaya) → `atItem` (`anim`, süre) → serbest. Yumak: bitince eşya 6–10 px kedinin baktığı yönde kayar, `onItemNudged` çağrılır (main.js `game.moveItem`). Taşınan/silinen eşyada `atItem`/`toItem` kedisi serbest kalır. Geliştirmede `__kedi.scene.forceInteract(itemId)`.
- [ ] e2e: `forceInteract('bowl')` → birkaç saniye içinde bir kedi `eat` animasyonunda, kasenin yakınında (`scene.debugInteract()`).
- [ ] Commit.

### Task 5: Belgeler ve yayın
- [ ] `docs/tasarim.md` "Eşya taşıma (2026-12-15)" bölümü; `ogrenme/12-esya-tasima.md`.
- [ ] `npm run build`, `npx vitest run`, `npx playwright test` yeşil → commit → `git push origin main` → Pages dağıtımı başarılı → canlı sitede kontrol.

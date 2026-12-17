# Kedi Ödülleri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her cins nadirliğe göre büyük, görünür bir üretim bonusu ve (nadir+) bir özellik versin.

**Architecture:** `src/core/perks.js` tek veri/hesap modülü: `breedBonus`, `breedProdMult`, `hasPerk`, `PERKS` ve özellik değerlerini döndüren küçük fonksiyonlar (`tapMult`, `pawRate`, `frenzyMs`, `frenzyMult`, `offlineCapSec`, `goldenGapMult`, `goldenPerFree`, `pityAt`, `basketDiscount`, `venueDiscount`, `passerbyMult`). Ekonomi ve UI bu fonksiyonları çağırır.

**Tech Stack:** Vite, düz JS, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-kedi-odulleri-design.md`

## Global Constraints
- Bonus: yaygın 0.05, nadir 0.15, epik 0.40, efsane 1.00; × (1 + 0.2 × ★), cinsler toplanır.
- Özellik tablosu specteki gibi; sayılar yalnızca `perks.js`'ten.
- Kayıt şeması değişmez. `tests/balance.test.js` aralıkları korunur.
- Metinler TR + EN.

## Review Focus
- Sahip olunmayan cinsin özelliği çalışmamalı (`hasPerk` yalnızca `state.breeds`).
- `state.stars` eksik/undefined → 0★ kabul.
- Eski kayıttaki legacyAdult cinsler: yıldız 0 ise de bonus alır.
- Coşku süresi yüklemede `frenzyMs(state)` ile kısılır (eski sabit 30 sn değil).
- Albüm kilitli kartta cins özelliği sızmaz ("?").

---

### Task 1: perks.js + ekonomi bağlantısı
**Files:** Create `src/core/perks.js`, `tests/perks.test.js`; Modify `src/core/economy.js`, `offline.js`, `basket.js`, `progress.js`, `kittens.js`, `src/game.js`, `src/scene/scene.js`, `tests/balance.test.js` (gerekirse `venueCost(next, s)`).
- [ ] Test: `breedProdMult(makeState({breeds:['sarman']}))` = 1.05; `breeds:['altin'], stars:{altin:5}` → 1 + 1×2 = 3; tüm cinsler 0★ → 1 + 6×.05+5×.15+4×.4+2×1 = 5.65. `tapValue` siyamla ×2; `pawRate` kraliyetle 0.15; `frenzyMs` duman → 45000; `frenzyMult` bulut → 7; `offlineCapSec` gece → 12×3600; `pityAt` rusmavisi → 6; `basketPrice` çikolata → %85; `venueCost('bahce', s)` inci → %80; `goldenPerFree` lila → 3; `goldenGapMult` altin → 0.5; `passerbyMult` sfenks → 3; sahip olunmayan cins → varsayılan.
- [ ] Uygula; `globalMultiplier` eski cins/yıldız çarpanlarını `breedProdMult` ile değiştirir; patiler `pawRate`.
- [ ] `npx vitest run` → hepsi yeşil (denge tutmazsa yüzdeleri düşür, spec'e yaz).
- [ ] Commit.

### Task 2: Görünürlük (açılış, albüm, metinler)
**Files:** Modify `src/ui/basket.js`, `src/ui/album.js`, `src/i18n/tr.json`, `en.json`, `src/style.css`, `tests/basket-ui.test.js`.
- [ ] Test: yeni cins açılışında `.bo-reward` "+%15 üretim" ve özellik metnini içerir; tekrar çıkışta yeni toplam yüzde; albüm açık kartta `.album-perk`, kilitli kartta "?".
- [ ] `perkText(lang, breedId)` ve `bonusPct(state, breedId)` yardımcıları; `odds.stars`, `odds.pityBody`, albüm bonusu yeni değerleri söyler.
- [ ] Testler + e2e yeşil; commit.

### Task 3: Belgeler ve yayın
- [ ] `docs/tasarim.md` "Kedi ödülleri" bölümü, `ogrenme/13-kedi-odulleri.md`.
- [ ] Build, push (GitHub Pages).

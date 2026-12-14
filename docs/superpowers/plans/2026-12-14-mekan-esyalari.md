# Mekân Eşyaları Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her mekânda, önceki mekânların her eşyasının o mekâna özgü ayrı bir sürümü olsun. Taşınınca önceki eşyalar sıfırlanır, harcanan mırlama geri verilir.

**Architecture:** `src/data/items.js` 15 kök eşyaya ek olarak 30 "yenilenmiş" eşyayı bir tablodan üretir (`base` alanı köken eşyayı gösterir). Taşınma kuralı `src/core/renew.js` içinde saf bir fonksiyondur. `checkUnlocks` ve kayıt yükleme bu fonksiyonu çağırır. Görseller ve sahne yerleşimi `tools/build_assets.py` ile üretilir.

**Tech Stack:** Vite + düz JS, Vitest, Python/Pillow (asset üretimi), Playwright (e2e).

**Spec:** `docs/superpowers/specs/2026-12-14-mekan-esyalari-design.md`

## Global Constraints

- Mekân eşikleri değişmez: `VENUE_THRESHOLDS = { bahce: 5e4, kafe: 2e8, cati: 1e13, otel: 1e15 }`.
- Geliştirme kademeleri değişmez: `UPGRADE_TIERS` (10/25/50/100 adet; mult 20/200/5000/1e5; her kademe ×2).
- Mekân başına eşya: sokak 3, bahçe 6, kafe 9, çatı 12, otel 15 (toplam 45).
- Yeni eşya kimliği: `<kök>_<mekân>`, ör. `bowl_bahce`, `cushion_otel`.
- Geri ödeme `earn()` ile yapılmaz; `totalEarned` ve `lifetimeEarned` değişmez, yalnızca `purrs` artar.
- Yalnızca `item.venue === state.venue` olan eşyalar alınır ve geliştirilir.
- Kayıt sürümü `SAVE_VERSION = 3`; 1 ve 2 de okunur.
- Görseller: `public/assets/items/{id}.png` + `{id}-t1..t4.png`; kademe görseli en çok +4 px geniş/yüksek, genişlik farkı çift (yatay merkez sabit).
- Adlar (TR) spec'teki tablodan birebir alınır.
- Denge testleri geçer: bahçe 10–25 dk, kafe 120–300 dk, ilk sahiplendirme 6–20 saat, otel 100–250 saat, çatı < otel.
- Her commit mesajı şu satırla biter: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Offline'da eşik geçme:** Oyuncu uygulamayı kapatıp açtığında offline kazançla mekân atlarsa yenileme bir kez uygulanır ve geri ödeme bir kez verilir; taşınma penceresi gösterilir. → Task 2 testi `checkUnlocks iki eşiği birden geçince tek geri ödeme`.
2. **Eski kayıt (v2, kafede, sokak+bahçe eşyalı) yüklenir:** Sokak ve bahçe eşyaları 0'lanır, harcananı geri gelir, kafe eşyaları korunur. Kayıt tekrar yüklenince ikinci kez geri ödeme olmaz. → Task 3 testleri.
3. **Sahiplendirme sonrası:** 45 eşyanın hepsi 0, geliştirmeler boş, mekân sokak. → Task 2 testi `adopt yeni eşyaları da sıfırlar`.
4. **Geçmiş mekânın eşyası satın alınmaya çalışılır** (eski bir düğme ya da debug): `buyItem` false döner, mırlama değişmez. → Task 2 testi.
5. **Otel sahnesi 15 eşyayla:** Yuvalar yürüme alanının içinde ve birbirinden ayrık; e2e ekran görüntüsünde eşyalar kedileri tümüyle örtmez. → Task 6 (`test_build_assets.py` yuva çakışma denetimi + otel ekran görüntüsü).

---

### Task 1: Yenilenmiş eşya verisi

**Files:**
- Modify: `src/data/items.js`
- Test: `tests/items.test.js` (yeni)

**Interfaces:**
- Produces:
  - `ITEMS`: 45 öğe; her öğe `{ id, baseCost, pps, venue, base }`. Kök eşyalarda `base === id`.
  - `VENUES` (değişmez), `ITEM_BY_ID` (45 öğe).
  - `itemsOfVenue(venue: string) => Item[]`: o mekânda satılan eşyalar, ucuzdan pahalıya.
  - `RENEW_EFF: number`: yenilenmiş eşyaların üretim/fiyat oranının, mekânın en ucuz kendi eşyasının oranına çarpanı (başlangıç 1; Task 5 ayarlar).

- [ ] **Step 1: Write the failing tests** (`tests/items.test.js`)

```js
it('mekân başına eşya sayısı 3/6/9/12/15', () => {
  expect(VENUES.map((v) => itemsOfVenue(v).length)).toEqual([3, 6, 9, 12, 15]);
  expect(ITEMS.length).toBe(45);
});
it('her yenilenmiş eşyanın kökü önceki bir mekânda', () => {
  for (const i of ITEMS.filter((x) => x.base !== x.id)) {
    expect(i.id).toBe(`${i.base}_${i.venue}`);
    expect(VENUES.indexOf(ITEM_BY_ID[i.base].venue)).toBeLessThan(VENUES.indexOf(i.venue));
  }
});
it('yenilenmiş eşyalar mekânın kendi eşyalarından ucuz, köken sırasını korur', () => {
  for (const v of VENUES.slice(1)) {
    const own = itemsOfVenue(v).filter((i) => i.base === i.id);
    const renewed = itemsOfVenue(v).filter((i) => i.base !== i.id);
    const cheapestOwn = Math.min(...own.map((i) => i.baseCost));
    expect(Math.max(...renewed.map((i) => i.baseCost))).toBeLessThan(cheapestOwn);
    const order = ITEMS.filter((i) => i.base === i.id).map((i) => i.id);
    const costs = [...renewed].sort((a, b) => order.indexOf(a.base) - order.indexOf(b.base)).map((i) => i.baseCost);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
  }
});
it('yenilenmiş eşyanın üretim/fiyat oranı mekânın kendi eşyalarınınkini aşmaz', () => {
  for (const v of VENUES.slice(1)) {
    const own = itemsOfVenue(v).filter((i) => i.base === i.id);
    const maxOwn = Math.max(...own.map((i) => i.pps / i.baseCost));
    for (const r of itemsOfVenue(v).filter((i) => i.base !== i.id)) expect(r.pps / r.baseCost).toBeLessThanOrEqual(maxOwn * (1 + 1e-9));
  }
});
```

- [ ] **Step 2: Run and see it fail:** `npx vitest run tests/items.test.js` → FAIL (`itemsOfVenue` tanımsız).

- [ ] **Step 3: Implement in `src/data/items.js`**

Kök tablo bugünkü haliyle kalır (her öğeye `base: id` eklenir). Yenilenmiş eşyalar döngüyle üretilir. Mekân v (v ≥ 1) için kökleri önceki mekânlarda olan n = 3v eşya, köken sırasıyla k = 0..n−1:

```js
// C_prev: önceki mekânın en ucuz kendi eşyası, C_v: bu mekânın en ucuz kendi eşyası
baseCost_k = C_prev * (C_v / C_prev) ** ((k + 1) / (n + 1));
pps_k     = baseCost_k * (ownFirst.pps / ownFirst.baseCost) * RENEW_EFF;
```

Sonuç sayılar `Number(x.toPrecision(2))` ile yuvarlanır. `itemsOfVenue` `baseCost`'a göre sıralar.

- [ ] **Step 4: Run:** `npx vitest run tests/items.test.js` → PASS. `npx vitest run` → i18n "her eşyanın adı var" testi FAIL verir (Task 4'te düzelir). Diğer bütün testler PASS olmalı. Bozulan başka test varsa kök eşyaların kimliği veya sırası değişmiş demektir; düzelt.

- [ ] **Step 5: Commit** — `git commit -m "Mekân eşyaları: 30 yenilenmiş eşya verisi"` (yalnız bu iki dosya).

---

### Task 2: Taşınma kuralı (yenileme + geri ödeme) ve satın alma sınırı

**Files:**
- Create: `src/core/renew.js`
- Modify: `src/core/progress.js`, `src/core/economy.js`, `src/core/upgrades.js`, `src/core/achievements.js`, `src/game.js`
- Test: `tests/renew.test.js` (yeni), `tests/progress.test.js`, `tests/economy.test.js`, `tests/achievements.test.js`

**Interfaces:**
- Consumes: `ITEMS`, `itemsOfVenue`, `VENUES` (Task 1).
- Produces:
  - `spentOn(itemId: string, owned: number, tier: number) => number`: `Σ_{j<owned} baseCost·1.15^j + Σ_{t≤tier} upgradeCost(item, t)`.
  - `renewTo(state, venue: string) => number`: venue'den önceki mekânlara ait bütün eşyaların adet/geliştirmesini 0'lar, toplam `spentOn` kadar `state.purrs`'e ekler, geri ödemeyi döndürür. venue'nün kendi eşyalarına dokunmaz.
  - `checkUnlocks(state) => { venue: string|null, breeds: [], refund: number }`: mekân ilerlediyse yeni mekân için `renewTo` bir kez çağrılır.
  - `canBuyItem` / `availableUpgrades`: yalnızca `item.venue === state.venue`.
  - `game` olayı `unlock` yükü `{ venue, breeds, refund }`.

- [ ] **Step 1: Write the failing tests**

`tests/renew.test.js`:
```js
it('spentOn adet ve geliştirme fiyatlarını toplar', () => {
  expect(spentOn('bowl', 2, 0)).toBeCloseTo(15 + 15 * 1.15);
  expect(spentOn('bowl', 10, 1)).toBeCloseTo(sumCost(15, 10) + 15 * 20);
});
it('renewTo önceki mekânları 0lar, harcananı geri verir, kazanç sayaçları değişmez', () => {
  const s = makeState({ venue: 'bahce', purrs: 5, totalEarned: 6e4, lifetimeEarned: 6e4,
    items: { ...zeros(), bowl: 10, yarn: 3, cushion: 2 }, upgrades: { bowl: 1 } });
  const refund = renewTo(s, 'bahce');
  expect(refund).toBeCloseTo(spentOn('bowl', 10, 1) + spentOn('yarn', 3, 0));
  expect(s.purrs).toBeCloseTo(5 + refund);
  expect([s.items.bowl, s.items.yarn, s.upgrades.bowl ?? 0]).toEqual([0, 0, 0]);
  expect(s.items.cushion).toBe(2);
  expect([s.totalEarned, s.lifetimeEarned]).toEqual([6e4, 6e4]);
});
```
`tests/progress.test.js`:
```js
it('checkUnlocks iki eşiği birden geçince tek geri ödeme', () => {
  const s = makeState({ totalEarned: 3e8, items: { ...zeros(), bowl: 5, cushion: 4 } });
  const r = checkUnlocks(s);
  expect(r.venue).toBe('kafe');
  expect(r.refund).toBeCloseTo(spentOn('bowl', 5, 0) + spentOn('cushion', 4, 0));
  expect(checkUnlocks(s).refund).toBe(0);
});
```
`tests/economy.test.js`:
```js
it('geçmiş mekânın eşyası alınamaz', () => {
  const s = makeState({ venue: 'bahce', purrs: 1e6 });
  expect(buyItem(s, 'bowl')).toBe(false);
  expect(s.purrs).toBe(1e6);
  expect(buyItem(s, 'bowl_bahce')).toBe(true);
});
it('adopt yeni eşyaları da sıfırlar', () => { /* bowl_otel:3, upgrades{bowl_otel:1}, venue otel, pati alınabilir → adopt → 45 eşya 0, upgrades {}, venue sokak */ });
```
`tests/achievements.test.js`: `allItems` otelde 15 eşyanın hepsi ≥1 iken kazanılır, otelde biri 0 iken ve kafede 9/9 iken kazanılmaz.

- [ ] **Step 2: Run:** `npx vitest run tests/renew.test.js tests/progress.test.js tests/economy.test.js tests/achievements.test.js` → FAIL.

- [ ] **Step 3: Implement**
  - `src/core/renew.js`: `spentOn`, `renewTo` yukarıdaki imzalarla.
  - `progress.js`: döngüden sonra `venue` doluysa `refund = renewTo(state, state.venue)`.
  - `economy.js`: `canBuyItem` → `item.venue === state.venue`. `isVenueOpen` kalır (mağazadaki kilit gösterimi kullanır).
  - `upgrades.js`: `availableUpgrades` aynı koşula geçer.
  - `achievements.js`: `allItems` → `s.venue === 'otel' && itemsOfVenue('otel').every((i) => (s.items[i.id] || 0) >= 1)`.
  - `game.js`: `unlocks()` içindeki `emit('unlock', r)` yükü `refund`'ı taşır (değişiklik gerekmez, doğrula). `shopRows` yalnızca `itemsOfVenue(state.venue)` ve sonraki mekânın kök 3 eşyasını (kilitli) listeler; `lockedLabel` aynı kalır.
  - `main.js` `applyDebugParams`: eşik ayarlandıktan sonra `g.unlocks()` çağrıldığını doğrula; çağrılmıyorsa ekle (spec: `?venue=` taşınma kuralını uygular).

- [ ] **Step 4: Run:** aynı komut → PASS. Ardından `npx vitest run` → yalnızca i18n ve balance FAIL olabilir (Task 4–5).

- [ ] **Step 5: Commit** — `"Mekân eşyaları: taşınınca yenileme ve geri ödeme"`.

---

### Task 3: Kayıt sürümü 3 ve eski kayıt göçü

**Files:**
- Modify: `src/core/state.js`, `src/game.js`, `tests/helpers.js` (`version: 3`)
- Test: `tests/state.test.js`

**Interfaces:**
- Consumes: `renewTo` (Task 2).
- Produces: `deserialize(text, now) => { state, corrupt, welcome, renewed: number }`. `renewed` = göçte verilen geri ödeme (0 = göç yok). `game.renewedOnLoad: number`.

- [ ] **Step 1: Write the failing tests** (`tests/state.test.js`)

```js
it('v2 kayıt kafede: sokak+bahçe eşyaları geri ödenir, kafe eşyaları kalır', () => {
  const raw = { ...v2Save(), venue: 'kafe', purrs: 10, items: { bowl: 4, cushion: 2, counter: 3 }, upgrades: { cushion: 0 } };
  const { state, renewed } = deserialize(JSON.stringify(raw), 0);
  expect(renewed).toBeCloseTo(spentOn('bowl', 4, 0) + spentOn('cushion', 2, 0));
  expect(state.purrs).toBeCloseTo(10 + renewed);
  expect([state.items.bowl, state.items.cushion, state.items.counter]).toEqual([0, 0, 3]);
  expect(state.version).toBe(3);
});
it('göç bir kez olur: yeniden kaydedip yükleyince geri ödeme yok', () => {
  const first = deserialize(JSON.stringify({ ...v2Save(), venue: 'bahce', items: { bowl: 4 } }), 0);
  expect(deserialize(serialize(first.state), 0).renewed).toBe(0);
});
it('v2 kayıt sokakta: göç yok', () => { /* renewed 0, eşyalar aynı */ });
it('v3 kayıtta yeni eşya kimlikleri okunur', () => { /* items.bowl_bahce: 7 korunur */ });
```

- [ ] **Step 2: Run:** `npx vitest run tests/state.test.js` → FAIL.

- [ ] **Step 3: Implement**
  - `SAVE_VERSION = 3`; kabul edilen sürümler 1, 2, 3.
  - Sürüm < 3 ise ve `state.venue !== 'sokak'` ise okuma bitince `renewed = renewTo(state, state.venue)`.
  - `game.js`: `game.renewedOnLoad = loaded.renewed`.
  - `tests/helpers.js`: `version: 3`.

- [ ] **Step 4: Run:** `npx vitest run tests/state.test.js` → PASS.

- [ ] **Step 5: Commit** — `"Kayıt v3: eski kayıtta eşyalar bir kez yenilenir"`.

---

### Task 4: Çeviriler ve taşınma/göç bildirimi

**Files:**
- Modify: `src/i18n/tr.json`, `src/i18n/en.json`, `src/main.js`
- Test: `tests/i18n.test.js` (mevcut "her eşyanın adı var" testi kapsar), `tests/game.test.js`

**Interfaces:**
- Consumes: `unlock` olayı `{ venue, refund }` (Task 2), `game.renewedOnLoad` (Task 3).
- Produces: anahtarlar `item.<id>.name`, `item.<id>.desc` (30 yeni × 2 dil), `moved.refund` (`{n}` yer tutucu), `renewed.title`, `renewed.body` (`{n}`).

- [ ] **Step 1: Write the failing test** (`tests/i18n.test.js`)

```js
it('taşınma geri ödeme metni sayıyı içerir', () => {
  expect(t('tr', 'moved.refund', { n: '12K' })).toContain('12K');
  expect(t('en', 'renewed.body', { n: '12K' })).toContain('12K');
});
```

- [ ] **Step 2: Run:** `npx vitest run tests/i18n.test.js` → FAIL.

- [ ] **Step 3: Implement**
  - 30 TR adı spec tablosundan birebir. TR açıklamalar kısa, bugünkülerin üslubunda (≤ 40 karakter). EN adları ve açıklamaları karşılık gelen anlamda.
  - TR metinler: `"moved.refund": "Eski eşyaların yenilendi, {n} mırlama geri geldi."`, `"renewed.title": "Eşyalar yenilendi"`, `"renewed.body": "Her mekânın artık kendi eşyaları var. Eski eşyaların karşılığı olan {n} mırlama hesabına eklendi."`
  - `main.js`: taşınma modalı `refund > 0` ise gövdeye `moved.refund` satırını `formatNumber` ile ekler. Açılışta `game.renewedOnLoad > 0` ise hoş geldin penceresiyle aynı modal düzeninde bir kez `renewed.*` gösterilir.

- [ ] **Step 4: Run:** `npx vitest run` → yalnızca balance FAIL olabilir.

- [ ] **Step 5: Commit** — `"Mekân eşyaları: adlar (TR/EN) ve yenileme bildirimi"`.

---

### Task 5: Denge

**Files:**
- Modify: `tests/balance.test.js` (bot), `src/data/items.js` (`RENEW_EFF` ve gerekirse ara değer)

**Interfaces:**
- Consumes: `checkUnlocks` geri ödemesi, `itemsOfVenue`.

- [ ] **Step 1: Botu yeni kurala uyarla:** Eşik döngüsü yerine `checkUnlocks(s)` çağrılır (geri ödeme dahil). Aday eşyalar `itemsOfVenue(s.venue)` olur.
- [ ] **Step 2: Yeni test ekle:** `it('taşınma üretimi yarıdan fazla düşürmez', …)`. Her taşınmadan 60 oyun saniyesi sonra üretim, taşınmadan hemen önceki üretimin en az %50'si olmalı.
- [ ] **Step 3: Run:** `npx vitest run tests/balance.test.js` → mevcut aralıklar ve yeni test.
- [ ] **Step 4: Ayarla:** Aralık dışındaysa yalnızca `RENEW_EFF`'i değiştir. Task 1'in oran testi `RENEW_EFF ≤ 1`'e izin verir; > 1 gerekirse durup kullanıcıya sor, çünkü spec "kendi eşyalarını gölgede bırakmasın" diyor. Kullanılan değeri ve simülasyon sonuçlarını (bahçe/kafe dakika, sahiplendirme/otel saat) commit mesajına yaz.
- [ ] **Step 5: Run:** `npx vitest run` → hepsi PASS.
- [ ] **Step 6: Commit** — `"Denge: yenilenmiş eşyalar (RENEW_EFF=…)"`.

---

### Task 6: Görseller ve sahne yerleşimi

**Files:**
- Modify: `tools/build_assets.py`, `tools/test_build_assets.py`, `src/scene/layout.js` (`PERCHES`), `assets/LISANSLAR.md` gerekmez (aynı "bizim" satırı)
- Generated: `public/assets/items/<30 id>{,-t1..t4}.png`, `src/data/venues.json`
- Test: `tools/test_build_assets.py`, `tests/e2e` (otel ekran görüntüsü)

**Interfaces:**
- Consumes: 45 eşya kimliği (Task 1).
- Produces: `ITEM_ART[id]` ve `<id>_tiers()` 30 yeni eşya için. `VENUE_LAYOUT[v].itemSlots` mekânın bütün eşyalarını içerir. Oturulabilir yeni eşyalar `PERCHES` (JS) ve `SEATS` (py) içinde.

- [ ] **Step 1: Testi sıkılaştır** (`test_build_assets.py`):
  - `item_venues()` yeni kimlikleri okur (regex `\w+` alt çizgiyi zaten kapsar; doğrula).
  - Yuva çakışma denetimi: aynı mekânda iki yuvanın x farkı < 8 ve y farkı < 4 ise hata.
  - Yeni eşyalar için "kademe 0 görseli değişmiş" git denetimi HEAD'de dosya yoksa atlanır (mevcut `GIT_NOTE` davranışı).
- [ ] **Step 2: Run:** `npm run assets` → FAIL (30 eşya eksik, itemSlots eksik).
- [ ] **Step 3: Çiz** — Mekân başına bir commit (bahçe 3, kafe 6, çatı 9, otel 12 eşya):
  - `item_<id>()`: kök eşyanın ayak izine yakın boyut (± 6 px). Malzeme ve renk mekânın havasından: bahçe toprak/ahşap/yeşil, kafe porselen/kahve/krem, çatı bakır/kiremit/gece mavisi, otel gümüş/kadife bordo/altın. Palet bugünkü `R`/`from_rows` çizimleriyle aynı ailede.
  - `<id>_tiers()`: mevcut `tiers()` + `Tier` yardımcılarıyla (birikimli: dolgunluk → renk → altın süs → parıltı/taç).
  - `VENUE_LAYOUT[v].itemSlots`: kendi 3 eşyası bugünkü yerinde kalır. Yenilenmiş eşyalar arka sıraya (`zone.minY` − 10 … `minY`) ve kenarlara dizilir. Yükseklerse küçük eşyalar rafa/duvar önüne konur.
  - Her mekân sonrası: `npm run assets` → o mekân için hata yok.
- [ ] **Step 4: Oturma:** Oturmaya uygun yeni eşyalar (en az: `cathouse_kafe`, `cattree_cati`, `cattree_otel`, `scratcher_*`) için `PERCHES` + `SEATS`. `tests/` altındaki `perchPoints` testi yeni bir girdiyle genişletilir.
- [ ] **Step 5: Görsel kontrol:** `npx playwright test` + `?debug=1&venue=otel&purrs=1e17` ile iPhone ve küçük Android ekranında ekran görüntüleri (`docs/ekranlar/iphone-tr-otel-esyalar.png`, `kucuk-en-otel-esyalar.png`). 15 eşya görünür, kediler tümüyle örtülmez.
- [ ] **Step 6: Run:** `npm run assets && npx vitest run && npx playwright test` → PASS.
- [ ] **Step 7: Commit** — her mekân ayrı: `"Eşya çizimleri: <mekân> (n eşya × 5 görünüm)"`.

---

### Task 7: Belgeler ve yayın

**Files:**
- Modify: `docs/tasarim.md` (Mekânlar bölümü: "Eski mekânın eşyaları üretmeye devam eder" cümlesi yeni kuralla değişir + "Mekân eşyaları (2026-12-14)" bölümü)
- Create: `ogrenme/11-mekan-esyalari.md` (ne yapıldı, kayıt göçü neden gerekti, denge nasıl ayarlandı)

- [ ] **Step 1:** Belgeleri yaz.
- [ ] **Step 2: Run:** `npm run build` → başarılı. `npx vitest run` → PASS.
- [ ] **Step 3: Commit** — `"docs: mekân eşyaları"`.
- [ ] **Step 4:** `main`'e push → GitHub Pages dağıtımı (`gh run watch`) → https://kedi.berkin.help açılır, `?debug=1&venue=kafe` ile mağazada 9 eşya görünür.

# Aşama 1 – Tarayıcıda Oynanabilir Kedi Oyunu – Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tarayıcıda baştan sona oynanabilen, kayıt tutan, EN/TR, pixel art kedi idle clicker (mobil uygulamaya çevrilmeye hazır).

**Architecture:** Oyun mantığı (`src/core/`) saf, DOM'suz ve Vitest ile test edilen fonksiyonlardan oluşur. Görseller Python araçlarıyla (`tools/`) CC0 paketten derleme öncesi üretilip `public/assets/` altına yazılır; tarayıcı yalnızca hazır PNG'leri çizer. Sahne canvas'ta, arayüz HTML/CSS'te; ikisi `src/main.js` içindeki oyun döngüsünde birleşir.

**Tech Stack:** Node 26, Vite, düz JavaScript (ES modülleri), Vitest, HTML canvas, Python 3 + Pillow (asset araçları), Playwright (uçtan uca test).

**Spec:** `docs/tasarim.md`

## Global Constraints

- Proje kökü: `/Volumes/Storage/Claude/kedi-oyunu`, git deposu; her görev sonunda commit.
- Fiyat formülü: `taban × 1.15^sahip_olunan`; kilometre taşları 25/50/100 adet → o eşyanın üretimi her biri için ×2.
- Sevgi eli: ilk fiyat 100, her seviye ×5; dokunma = `1 × 2^seviye + 0.05 × saniyelik_üretim`.
- Mekân eşikleri (toplam kazanılan mırlama): bahçe 50 000, kafe 50 000 000. Taşınma otomatik ve kalıcı.
- Offline kazanç: `üretim/sn × süre`, en fazla 8 saat; pencere yalnızca süre > 60 sn ise.
- Kayıt: 10 sn'de bir ve `visibilitychange` → hidden; şema sürümü `1`; anahtar `kedi-oyunu-save`.
- Aynı anda en fazla 6 kedi görünür. Sahne mantıksal çözünürlüğü 112×110, tam sayı katıyla büyütülür, `image-rendering: pixelated`.
- Dil: cihaz dili `tr*` ise Türkçe, aksi halde İngilizce; tüm metinler `src/i18n/{en,tr}.json` içinde.
- Sayı biçimi: <10 → bir ondalık gerekiyorsa (`0.1`, `2.5`), <1000 → tam sayı, sonra `K M B T` bir ondalıkla (`1.2K`), ≥1e15 → `1.0e15`.
- Yalnızca CC0 asset; her asset `assets/LISANSLAR.md`'de kaynak + lisansla kayıtlı.
- Her görev, yapılanı kullanıcıya anlatan bir not ekler: `ogrenme/NN-konu.md` (Türkçe, ≤1 sayfa: ne, neden, kendin nasıl yaparsın).

## Review Focus

1. **Bozuk/eksik kayıt** (elle düzenlenmiş JSON, eski sürüm, boş string) → oyun çökmeden sıfırdan başlar, bozuk veri `kedi-oyunu-save-bozuk` anahtarına yedeklenir. (Task 3)
2. **Cihaz saati geri alınmış** (negatif süre) veya haftalarca kapalı kalmış → offline kazanç 0 veya 8 saatle sınırlı, NaN yok. (Task 4)
3. **Satın alma butonuna art arda hızlı dokunma**, para tam bir alımlık → tek alım, mırlama asla negatif olmaz. (Task 2)
4. **Sekme arka planda kalıp geri gelme** (requestAnimationFrame durur) → döngü adımı 1 sn ile sınırlı; aradaki süre offline yoluyla hesaplanır, çift sayılmaz. (Task 8)
5. **Küçük ekran (360×640) ve iPhone güvenli alanları**, Türkçe uzun metinler → taşma ya da kesilen buton yok. (Task 9)

---

### Task 1: Proje iskeleti ve sayı biçimlendirme

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `src/style.css`, `.gitignore`, `src/core/format.js`, `tests/format.test.js`, `ogrenme/01-proje-kurulumu.md`

**Interfaces:**
- Produces: `formatNumber(n: number): string`; npm scriptleri `dev`, `build`, `test`.

- [ ] **Step 1:** `git init`; `npm init -y`; `npm i -D vite vitest`; scriptler: `"dev": "vite"`, `"build": "vite build"`, `"test": "vitest run"`. `.gitignore`: `node_modules`, `dist`. `index.html` `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` içerir ve `src/main.js`'i yükler.
- [ ] **Step 2: Failing test** `tests/format.test.js`:
```js
expect(formatNumber(0)).toBe('0'); expect(formatNumber(0.1)).toBe('0.1');
expect(formatNumber(2.5)).toBe('2.5'); expect(formatNumber(15)).toBe('15');
expect(formatNumber(999)).toBe('999'); expect(formatNumber(1234)).toBe('1.2K');
expect(formatNumber(3_400_000)).toBe('3.4M'); expect(formatNumber(5.6e9)).toBe('5.6B');
expect(formatNumber(7.8e12)).toBe('7.8T'); expect(formatNumber(1e15)).toBe('1.0e15');
expect(formatNumber(999_999)).toBe('1.0M');   // yuvarlama bir üst birime taşar
```
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** `src/core/format.js` içinde `formatNumber` yaz (999 950 gibi yuvarlanınca 1000.0K olacak değerler bir üst birime geçer).
- [ ] **Step 5:** `npm test` → PASS; `npm run dev` sayfayı açar (boş da olsa hata yok).
- [ ] **Step 6:** `ogrenme/01-proje-kurulumu.md` (Vite nedir, npm scriptleri, git neden). Commit: `proje iskeleti ve sayı biçimi`.

### Task 2: Eşya verisi ve ekonomi

**Files:**
- Create: `src/data/items.js`, `src/core/economy.js`, `tests/economy.test.js`, `tests/balance.test.js`, `ogrenme/02-idle-ekonomisi.md`

**Interfaces:**
- Consumes: —
- Produces:
  - `ITEMS: Array<{id, baseCost, pps, venue}>` — sırayla `bowl 15 0.1 sokak`, `box 100 1 sokak`, `yarn 1100 8 sokak`, `cushion 12000 47 bahce`, `scratcher 130000 260 bahce`, `cathouse 1.4e6 1400 bahce`, `cattree 2e7 7800 kafe`, `counter 3.3e8 44000 kafe`.
  - `VENUES = ['sokak','bahce','kafe']`
  - `itemCost(item, owned): number`
  - `itemMultiplier(owned): number` (1, 2, 4, 8)
  - `productionPerSec(state): number`
  - `tapValue(state): number`
  - `tapUpgradeCost(level): number` (= 100 × 5^level)
  - `canBuyItem(state, itemId): boolean` (para yeterli **ve** eşyanın mekânı açık)
  - `buyItem(state, itemId): boolean`, `buyTapUpgrade(state): boolean` — state'i yerinde değiştirir, başarıda true.
  - `earn(state, amount): void` — `purrs` ve `totalEarned` artırır.
  - State şekli (Task 3 oluşturur): `{version:1, purrs, totalEarned, items:{[id]:count}, tapLevel, venue, breeds:string[], lastSeen, settings:{sound:boolean, lang:'en'|'tr'|null}}`

- [ ] **Step 1: Failing tests** `tests/economy.test.js`:
  - `itemCost(bowl,0)===15`, `itemCost(bowl,10)` ≈ `15*1.15**10` (toBeCloseTo).
  - `itemMultiplier(24)===1`, `(25)===2`, `(50)===4`, `(100)===8`.
  - 3 kutu + 25 kap → `productionPerSec` = `3*1 + 25*0.1*2` = 8.
  - `tapValue` seviye 0, üretim 0 → 1; seviye 2, üretim 100 → 4 + 5 = 9.
  - `tapUpgradeCost(0)===100`, `(2)===2500`.
  - **Review Focus 3:** purrs = 15, `buyItem(bowl)` iki kez art arda → ilk true, ikinci false, `purrs===0`, `items.bowl===1`.
  - Mekân kilidi: venue `sokak`, purrs 1e9 → `buyItem(cushion)` false.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `src/data/items.js` ve `src/core/economy.js` yaz.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Denge simülasyonu** `tests/balance.test.js`: 0.1 sn adımlarla, saniyede 2 dokunuş yapan ve her adımda en iyi `pps/fiyat` oranlı alınabilir şeyi (eşya ya da sevgi eli; sevgi eli için kazanç = dokunma artışı × 2/sn) alan oyuncu; mekân geçişleri Task 4 kurallarıyla (burada `totalEarned` eşiği doğrudan kontrol edilir). Beklenen: bahçe **8–20 dk** arasında, kafe **90–300 dk** arasında açılır. Tutmazsa yalnızca `ITEMS` taban değerlerini ayarla ve yeni değerleri `docs/tasarim.md` tablosuna da yaz.
- [ ] **Step 6:** `npm test` → PASS. `ogrenme/02-idle-ekonomisi.md` (üstel fiyat, neden 1.15, kilometre taşları, simülasyonla denge). Commit: `ekonomi ve denge`.

### Task 3: Oyun durumu ve kayıt

**Files:**
- Create: `src/core/state.js`, `src/platform/storage.js`, `tests/state.test.js`, `ogrenme/03-kayit-sistemi.md`

**Interfaces:**
- Produces:
  - `createState(now: number): State` — purrs 0, items hepsi 0, tapLevel 0, venue `sokak`, breeds `['sarman']`, lastSeen now, settings `{sound:true, lang:null}`.
  - `serialize(state): string`, `deserialize(text: string|null, now: number): {state: State, corrupt: boolean}`.
  - `storage.load(): string|null`, `storage.save(text): void`, `storage.backupCorrupt(text): void` (localStorage; Aşama 2'de Capacitor Preferences'e geçecek tek dosya).

- [ ] **Step 1: Failing tests:** gidiş-dönüş (`deserialize(serialize(s))` eşit); `null` → yeni state, corrupt false; **Review Focus 1:** `'{bozuk'`, `''`, `'{"version":99}'`, sayısal alanı `"abc"` olan JSON → yeni state, `corrupt:true`; eksik alanlar (ör. `settings` yok) varsayılanla doldurulur, corrupt false.
- [ ] **Step 2:** FAIL. **Step 3:** yaz (sayısal alanlar `Number.isFinite` ve ≥0 kontrolü). **Step 4:** PASS.
- [ ] **Step 5:** `ogrenme/03-kayit-sistemi.md` (localStorage, şema sürümü, bozuk kayda dayanıklılık). Commit.

### Task 4: Offline kazanç, mekân ve kedi açılışları

**Files:**
- Create: `src/data/breeds.json`, `src/core/progress.js`, `src/core/offline.js`, `tests/progress.test.js`, `tests/offline.test.js`, `ogrenme/04-ilerleme.md`

**Interfaces:**
- Consumes: `productionPerSec`, `earn` (Task 2).
- Produces:
  - `breeds.json`: `[{id, sheet: 1..6, recolor: null | {hue, sat, lmul, ladd, eye?}, unlock: {type:'start'|'item'|'venue'|'earned', value}}]` — sırayla: `sarman` (1, start), `siyah` (2, item bowl), `tekir` (6, item box), `kizil` (1 renk, item yarn), `siyam` (3, item cushion), `krem` (1 renk, item scratcher), `beyaz` (5, item cathouse), `sfenks` (4, item cattree), `cikolata` (3 renk, item counter), `rusmavisi` (2 renk, venue bahce), `duman` (5 renk, venue kafe), `lila` (6 renk, earned 1e6), `altin` (1 renk, earned 1e9). Renk değerleri: deneme kodu `make.py` (kızıl `0.055,1.6,1.15,0.04`; krem `0.09,0.55,1.15,0.18`; Rus mavisi `hue 0.6, l*2.6+0.22, sat 0.16`, göz (181,170,48)→(90,200,110)); diğerleri yapanın seçimi.
  - `checkUnlocks(state): {venue: string|null, breeds: string[]}` — yeni açılanları state'e işler ve döndürür.
  - `offlineEarnings(state, now): {seconds, amount}` — `seconds = clamp((now - lastSeen)/1000, 0, 28800)`, `amount = productionPerSec × seconds`.

- [ ] **Step 1: Failing tests:** `totalEarned` 49 999 → venue sokak; 50 000 → `{venue:'bahce'}` ve breeds'e `rusmavisi`; ikinci çağrı tekrar döndürmez; ilk `box` alımı sonrası `tekir` açılır; 5e7 → kafe + `duman`. Offline: 2 saat, pps 10 → 72 000; 3 gün → 28 800 × pps; **Review Focus 2:** `now < lastSeen` → `{seconds:0, amount:0}`; `lastSeen` NaN → 0.
- [ ] **Step 2:** FAIL. **Step 3:** yaz. **Step 4:** PASS. **Step 5:** öğrenme notu, commit.

### Task 5: Çeviri (EN/TR)

**Files:**
- Create: `src/core/i18n.js`, `src/i18n/en.json`, `src/i18n/tr.json`, `tests/i18n.test.js`

**Interfaces:**
- Produces: `detectLang(navigatorLanguage: string): 'en'|'tr'`, `t(lang, key, params?): string` (`{n}` gibi yer tutucular), anahtarlar: `purrs`, `perSec`, `tab.items`, `tab.album`, `tab.settings`, `item.<id>.name`, `item.<id>.desc`, `venue.<id>`, `breed.<id>`, `tapUpgrade.name`, `offline.title`, `offline.body` (`{n}`), `offline.ok`, `locked` (`{venue}`), `moved` (`{venue}`), `newBreed` (`{breed}`), `settings.sound`, `settings.lang`, `settings.reset`, `settings.resetConfirm`.

- [ ] **Step 1: Failing tests:** `detectLang('tr-TR')==='tr'`, `('en-US')==='en'`, `('de')==='en'`; `en.json` ve `tr.json` aynı anahtar kümesine sahip; `t('tr','offline.body',{n:'3.2K'})` `3.2K` içerir; bilinmeyen anahtar anahtarın kendisini döndürür.
- [ ] **Step 2–4:** FAIL → yaz → PASS. Commit (öğrenme notu Task 9'da toplu: yerelleştirme).

### Task 6: Asset hattı (kediler, mekânlar, eşyalar)

**Files:**
- Create: `assets-src/pet-cats-pack/` (paketin içeriği, `License.txt` dahil), `tools/build_assets.py`, `tools/test_build_assets.py`, `assets/LISANSLAR.md`, `public/assets/...` (üretilen), `src/data/venues.json`, `ogrenme/05-asset-hatti.md`

**Interfaces:**
- Consumes: `src/data/breeds.json` (Task 4), `ITEMS` id'leri (Task 2).
- Produces:
  - `public/assets/cats/<breedId>/<anim>.png` — 50 px kare şeritler; anim adları: `idle, sit, lick, lay, sleep, stretch, meow, walk, eat` (eat = deneme yöntemi: idle karesinden kafa x≥30,y<27 alanı `[0,2,4,5,4,5,4,2]` px aşağı).
  - `public/assets/venues/{sokak,bahce,kafe}.png` — 112×110 arka planlar (deneme sahneleri dikey için uzatılmış: üstte gökyüzü/duvar, altta zemin alanı).
  - `public/assets/items/<itemId>.png` — her eşya için pixel art (kap: denemedeki mavi kap).
  - `src/data/venues.json`: `{[venue]: {catSpots:[{x,y}] (6 adet, ayak noktası), itemSlots:{[itemId]:{x,y}}}}` — yalnızca o mekânın eşyaları.

- [ ] **Step 1:** Paketi `assets-src/`a kopyala (indirme: itch.io sayfasında "No thanks, just take me to the downloads"; deneme kopyası `/private/tmp/claude-501/s/073665577708/scratchpad/spike/pack/x/Pet Cats Pack/`). `LISANSLAR.md`'ye paket adı, URL, CC0 yaz.
- [ ] **Step 2: Failing test** `tools/test_build_assets.py` (`python3 -I -m pytest tools` ya da düz `assert`'li betik): her breed × 9 anim dosyası var, yükseklik 50, genişlik 50'nin katı; 3 mekân 112×110; her item png var; `venues.json` her mekân için 6 catSpot içerir ve itemSlots anahtarları o mekânın `ITEMS` id'leriyle aynı.
- [ ] **Step 3:** FAIL. **Step 4:** `tools/build_assets.py` yaz (deneme betikleri `make.py`, `scenes.py` temel alınır). `npm` scripti: `"assets": "python3 -I tools/build_assets.py"`.
- [ ] **Step 5:** PASS. Üretilen PNG'leri gözle kontrol için bir montaj çıkar ve incele (stil tutarlılığı, eat animasyonunda boyun boşluğu yok).
- [ ] **Step 6:** `ogrenme/05-asset-hatti.md` (lisans okuma, renk değiştirme, neden derleme öncesi üretim, Piskel ile elle düzeltme). Commit.

### Task 7: Sahne çizimi

**Files:**
- Create: `src/scene/assets.js`, `src/scene/scene.js`, `tests/scene.test.js`

**Interfaces:**
- Consumes: assets ve `venues.json` (Task 6), state (Task 3).
- Produces:
  - `loadAssets(breeds, items): Promise<Assets>`
  - `createScene(canvas, assets): Scene` with `scene.update(dtSec, state)`, `scene.draw()`, `scene.hitTest(cssX, cssY): string|null` (dokunulan kedinin breedId'si), `scene.react(breedId)` (meow animasyonu + kalp parçacığı).
  - Saf yardımcılar (test edilen): `visibleCats(state): string[]` (en fazla 6, en son açılanlar öncelikli), `computeScale(cssWidth, cssHeight): number` (112×110'u sığdıran en büyük tam sayı, en az 1).

- [ ] **Step 1: Failing tests:** 13 breed açıkken `visibleCats` uzunluğu 6; 1 breed → `['sarman']`; `computeScale(390, 380)===3`, `(100,100)===1`.
- [ ] **Step 2–4:** FAIL → yaz → PASS. Sahne güncel mekânın arka planını, sahip olunan (≥1) eşyaları `itemSlots` konumlarında ve görünür kedileri `catSpots` konumlarında çizer. Kedi davranışı: her kedi 4–8 sn'de bir rastgele `idle/sit/lick/lay/sleep/stretch/eat` seçer; tek kareli animasyonlar tutulur. Canvas `devicePixelRatio` ile keskin kalır.
- [ ] **Step 5:** Commit.

### Task 8: Arayüz ve oyun döngüsü

**Files:**
- Create: `src/ui/hud.js`, `src/ui/shop.js`, `src/ui/album.js`, `src/ui/settings.js`, `src/ui/modal.js`, `src/ui/toast.js`, `src/game.js`, `tests/game.test.js`
- Modify: `src/main.js`, `src/style.css`, `index.html`

**Interfaces:**
- Consumes: Task 2–7'nin hepsi.
- Produces:
  - `createGame({storage, now}): Game` — `game.state`, `game.tick(dtSec)` (dt `min(dt, 1)` ile sınırlanır — **Review Focus 4**), `game.tap()`, `game.buy(itemId)`, `game.buyTap()`, `game.resume(now)` (offline kazanç uygular, `{seconds, amount}` döndürür), `game.save(now)`, `game.reset(now)`, `game.on(event, fn)`; olaylar: `unlock` ({venue, breeds}), `purchase`, `offline`.
  - `shopRows(state, lang): Array<{id, name, owned, cost, affordable, locked, lockedLabel}>` (saf, test edilir).
- [ ] **Step 1: Failing tests** (`tests/game.test.js`, sahte storage ve saat): `tick(5)` pps 10 → +10 (1 sn ile sınırlı); `resume` 2 saat sonra → amount = pps×7200 ve `lastSeen` güncellenir, ardından `tick` aynı süreyi tekrar saymaz; `buy` kilit açılışını tetikler ve `unlock` olayı yayar; `shopRows` sokakta `cushion` için `locked:true` ve `lockedLabel` bahçe adını içerir; `reset` kaydı sıfırlar.
- [ ] **Step 2–4:** FAIL → yaz → PASS.
- [ ] **Step 5:** `main.js`: varlıkları yükle → `createGame` → `resume` (>60 sn ise modal) → `requestAnimationFrame` döngüsü (tick, sahne update/draw, HUD 10 Hz güncellenir) → 10 sn'de bir ve `visibilitychange`'de kayıt, geri gelişte `resume`. Ekran düzeni tasarımdaki şema: üst sahne (~%45), sayaç, kaydırılan liste, alt sekmeler; `env(safe-area-inset-*)` uygulanır. Albüm: açılanlar animasyonlu, kilitliler siyah siluet. Ayarlar: ses, dil, onaylı sıfırlama. Dokunma: sahnedeki kediye → `tap()` + `scene.react`; boş alana dokunma da sayılır (en yakın kedi tepki verir).
- [ ] **Step 6:** `npm run dev` ile elle oyna: dokun, al, sekmeler, yenile → kayıt duruyor. Commit.

### Task 9: Ses, cila, uçtan uca test

**Files:**
- Create: `src/audio.js`, `public/assets/sfx/*`, `tests/e2e/play.spec.js`, `ogrenme/06-yerellestirme-ve-ses.md`, `ogrenme/07-test.md`
- Modify: `assets/LISANSLAR.md`, `src/style.css`, UI dosyaları

**Interfaces:**
- Produces: `audio.play(name: 'tap'|'buy'|'unlock')`, `audio.setEnabled(bool)`; ilk kullanıcı dokunuşunda AudioContext açılır.

- [ ] **Step 1:** CC0 sesler: tık/satın alma için Kenney "Interface Sounds" (CC0); miyav/mırlama için CC0 lisanslı bir kayıt (freesound.org, lisans filtresi "Creative Commons 0"). CC0 miyav bulunamazsa `tap` için de Kenney sesi kullanılır. Hepsi `LISANSLAR.md`'ye.
- [ ] **Step 2:** `game-designer` skill'i ile cila: sayaç artışında küçük zıplama, satın almada parçacık, kilit açılışında kutlama ekranı (yeni kedi + mekân). Debug parametreleri: `?debug=1&purrs=1e6&venue=bahce` (yalnızca dev ortamında).
- [ ] **Step 3: Uçtan uca test** (`test-playable-web-games` ve `playwright-cli` skill'leri; Playwright): 390×844 ve **Review Focus 5:** 360×640, `tr-TR` ve `en-US`: sayfa açılır, konsol hatası yok; kediye 20 dokunuş → sayaç artar; 15 mırlamayla kap alınır; yenileme sonrası kap 1 adet; `?debug=1&purrs=1e6` ile bahçe açılır ve sahne değişir; hiçbir buton ya da metin taşmaz (her satırın `scrollWidth <= clientWidth`).
- [ ] **Step 4:** Test PASS; ekran görüntüleri `docs/ekranlar/`.
- [ ] **Step 5:** `npm run build` hatasız. Öğrenme notları (yerelleştirme, ses lisansları, uçtan uca test). Commit: `aşama 1 tamam`.

import { test, expect } from '@playwright/test';

const count = (page) => page.locator('.hud-count').textContent().then(Number);
/** Kedilerin dolaştığı zemine dokun (sahne pikseli y≈186, dükkân panelinin üstü). */
async function sceneSettled(page) {
  await expect(page.locator('#loading')).toHaveCount(0);
  const y = () => page.locator('#scene').evaluate((n) => Math.round(n.getBoundingClientRect().y));
  let prev = null;
  await expect.poll(async () => { const v = await y(); const same = v === prev; prev = v; return same; }, { intervals: [150] }).toBe(true);
}
async function tapFloor(page) {
  await sceneSettled(page);
  const box = await page.locator('#scene').boundingBox();
  // sahne ekrandan büyük; doğrudan ekran koordinatına dokun (locator.tap onu kaydırmaya çalışır)
  await page.touchscreen.tap(page.viewportSize().width / 2, box.y + box.height * (186 / 320));
}

test.beforeEach(async ({ page }, testInfo) => {
  // günlük ödül penceresi her açılışta çıkar; kendi testi dışında kapalı (yalnızca geliştirme bayrağı)
  if (!testInfo.title.startsWith('günlük')) await page.addInitScript(() => { window.__skipDaily = true; });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
});

test('açılır, konsol hatası yok', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-acilis.png` });
  expect(page.errors).toEqual([]);
});

test('kediye 20 dokunuş sayacı artırır', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 20; i++) await tapFloor(page);
  await expect.poll(() => count(page)).toBeGreaterThanOrEqual(20);
});

test('eşya alımı cins açmaz; bedava sepet verilip açılınca kedi gelir', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(15); g.buy('bowl'); });
  expect(await page.evaluate(() => window.__kedi.game.state.breeds)).toEqual(['sarman']);
  const roll = await page.evaluate(() => { const g = window.__kedi.game; g.state.basket.pity = 9; g.grantFreeBaskets(1); return g.openBasket('free'); }); // garanti: yeni cins kesin
  expect(roll.isNew).toBe(true);
  expect(await page.evaluate(() => window.__kedi.game.state.breeds.length)).toBe(2);
  expect(await page.evaluate(() => window.__kedi.game.state.basket.free)).toBe(0);
  expect(page.errors).toEqual([]);
});

test('15 mırlamayla kap alınır ve yenilemeden sonra durur', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 16; i++) await tapFloor(page);
  await page.locator('.row:not(.venue-row)').nth(1).locator('.row-buy').tap();
  await expect(page.locator('.row:not(.venue-row)').nth(1).locator('.row-owned')).toHaveText('x1');
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(page.locator('.row:not(.venue-row)').nth(1).locator('.row-owned')).toHaveText('x1');
  expect(page.errors).toEqual([]);
});

test('otele taşınınca eski eşyalar yenilenir, 15 eşya sahnede', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=1e15&venue=otel&items=1');
  await expect(page.locator('.modal h2')).toHaveText(/Kedi Oteli|Cat Hotel/);
  await expect(page.locator('.modal')).toContainText(/geri geldi|came back/);
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await expect(page.locator('.row:not(.locked)')).toHaveCount(15 + 1); // 15 eşya + sevgi eli
  await sceneSettled(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-otel-esyalar.png` });
  expect(page.errors).toEqual([]);
});

test('bahçe açılınca taşınma penceresi çıkar', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=1e6&venue=bahce');
  await expect(page.locator('.modal h2')).toHaveText(/Arka Bahçe|Backyard/);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-bahce-acildi.png` });
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await expect(page.locator('.row.locked')).toHaveCount(3); // yalnızca bir sonraki mekânın (kafe) eşyaları kilitli görünür
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-bahce.png` });
});

test('sahne bütün ekranı boşluksuz kaplar', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0);
  const { w, h } = page.viewportSize() ? { w: page.viewportSize().width, h: page.viewportSize().height } : {};
  const box = await page.locator('#scene').boundingBox();
  expect(box.x).toBeLessThanOrEqual(0.5);
  expect(box.y).toBeLessThanOrEqual(0.5);
  expect(box.x + box.width).toBeGreaterThanOrEqual(w - 0.5);
  expect(box.y + box.height).toBeGreaterThanOrEqual(h - 0.5);
});

test('kediler yürüyerek yer değiştirir', async ({ page }) => {
  await page.goto('/?debug=1&purrs=1e6&venue=bahce');
  await page.locator('.modal .primary').tap();
  const shot = () => page.locator('#scene').evaluate((c) => c.toDataURL());
  const a = await shot();
  await page.waitForTimeout(2500);
  expect(await shot()).not.toBe(a);
});

test('panel tutamakla küçülür, sekmeye dokununca açılır', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0);
  const panelH = () => page.locator('#panel').evaluate((n) => n.getBoundingClientRect().height);
  expect(await panelH()).toBeGreaterThan(150);
  const sceneY = () => page.locator('#scene').evaluate((n) => n.getBoundingClientRect().y);
  await sceneSettled(page);
  const before = await sceneY();
  await page.locator('#handle').tap();
  await expect.poll(panelH).toBeLessThan(2);
  await expect.poll(sceneY).toBeGreaterThan(before + 40); // sahne panelle birlikte aşağı iner
  await page.locator('#tabs button[data-tab="items"]').tap();
  await expect.poll(panelH).toBeGreaterThan(150);
});

test('eşya satırları ne işe yaradığını yazar', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.row:not(.venue-row)').nth(1).locator('.row-effect')).toHaveText(/\+0\.1/);
  await expect(page.locator('.row:not(.venue-row)').nth(0).locator('.row-effect')).toHaveText(/\+1 → \+2/);
});

test('hiçbir satır ya da buton taşmaz', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=1e15&venue=kafe');
  await page.locator('.modal .primary').tap();
  for (const tab of ['items', 'album', 'dungeon', 'settings']) {
    await page.locator(`#tabs button[data-tab="${tab}"]`).tap();
    const overflow = await page.evaluate(() => [...document.querySelectorAll('.row, .row-buy, .setting, .album-card, #tabs button, #hud')]
      .filter((n) => n.offsetParent && n.scrollWidth > n.clientWidth + 1).map((n) => n.className || n.id));
    expect(overflow, tab).toEqual([]);
    // dokunma hedefleri en az 44 css piksel yüksek
    const small = await page.evaluate(() => [...document.querySelectorAll('button')]
      .filter((n) => n.offsetParent && n.getBoundingClientRect().height < 44).map((n) => n.textContent));
    expect(small, tab).toEqual([]);
    await page.screenshot({ path: `docs/ekranlar/${info.project.name}-${tab}.png` });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('yavrular sahnede, poşetli yoldan geçene dokununca mırlama gelir', async ({ page }) => {
  await page.goto('/?debug=1&kittens=2');
  await sceneSettled(page);
  expect(await page.evaluate(() => window.__kedi.game.state.kittens.length)).toBe(2);
  await page.locator('#handle').tap(); // kaldırım panel kapalıyken görünür
  await sceneSettled(page);
  await page.evaluate(() => window.__kedi.scene.spawnPerson(true));
  // yoldan geçen sahneye girene kadar bekle, sonra üstüne dokun
  await page.waitForTimeout(2500);
  const pos = await page.evaluate(() => window.__kedi.scene.debugPerson());
  const box = await page.locator('#scene').boundingBox();
  const before = await count(page);
  await page.touchscreen.tap(box.x + pos.x * box.width / 112, box.y + pos.y * box.height / 320);
  await expect.poll(() => count(page)).toBeGreaterThanOrEqual(before + 25);
  await expect(page.locator('.toast')).toBeVisible();
});

test('test parası düğmesi mırlama ekler', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.locator('#tabs button[data-tab="settings"]').tap();
  await page.getByRole('button', { name: '+1M' }).tap();
  await expect(page.locator('.hud-count')).toHaveText(/^1(\.0)?M$/);
});

test('kediler tırmalama oyuncağına zıplar, köpek geçer', async ({ page }) => {
  await page.goto('/?debug=1&purrs=1e6&venue=bahce');
  await page.locator('.modal .primary').tap();
  await page.evaluate(() => { const g = window.__kedi.game; g.state.purrs = 1e6; g.buy('scratcher'); window.__kedi.scene.spawnDog(); });
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugPerches().perches)).toBe(1);
  await page.evaluate(() => window.__kedi.scene.debugPerchNow());
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugPerches().perched), { timeout: 15_000 }).toBe(1);
});

test('mama kabı 10 adet olunca geliştirme satırı çıkar, alınınca kaybolur ve /sn artar', async ({ page }, info) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.state.items.bowl = 10; g.addPurrs(1000); });
  const row = page.locator('.upgrade-row');
  await expect(row).toHaveCount(1);
  await expect(row.locator('.row-name')).toHaveText(/Mama Kabı ×2|Food Bowl ×2/);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-gelistirme.png` });
  const rate = page.locator('.hud-rate');
  const before = await rate.textContent();
  await row.locator('.row-buy').tap();
  await expect(row).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.upgrades.bowl)).toBe(1);
  await expect(rate).not.toHaveText(before); // /sn arttı (0.1 → 0.2 civarı)
  expect(page.errors).toEqual([]);
});

test('çatı katı ve kedi oteli çizilir, konsol hatası yok', async ({ page }, info) => {
  for (const v of ['cati', 'otel']) {
    await page.goto(`/?debug=1&purrs=1e3&venue=${v}`);
    await expect(page.locator('.modal h2')).toHaveText(/Çatı Katı|Rooftop|Kedi Oteli|Cat Hotel/);
    await page.locator('.modal .primary').tap();
    await sceneSettled(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `docs/ekranlar/${info.project.name}-${v}.png` });
    expect(page.errors).toEqual([]);
  }
});

test('kedileri sahiplendir: kart etkinleşir, onaylanınca pati gelir, albüm kalır', async ({ page }, info) => {
  await page.goto('/');
  await sceneSettled(page);
  const card = page.locator('.adopt-card');
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('.adopt-btn')).toBeDisabled();
  await page.locator('#tabs button[data-tab="settings"]').tap();
  await page.getByRole('button', { name: '+1B' }).tap(); // kazanç artık mekân açmaz: pencere çıkmaz
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await page.locator('#tabs button[data-tab="items"]').tap();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('.adopt-btn')).toBeEnabled();
  const breedsBefore = await page.evaluate(() => window.__kedi.game.state.breeds.length);
  await card.locator('.adopt-btn').tap();
  await expect(page.locator('.modal h2')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-sahiplendir-onay.png` });
  await page.locator('.modal .secondary').tap(); // vazgeç: hiçbir şey olmaz
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  expect(await page.evaluate(() => window.__kedi.game.state.paws)).toBe(0);
  await card.locator('.adopt-btn').tap();
  await page.locator('.modal .primary').tap();
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.paws)).toBe(1);
  expect(await page.evaluate(() => window.__kedi.game.state.purrs)).toBe(0);
  expect(await page.evaluate(() => window.__kedi.game.state.breeds.length)).toBe(breedsBefore);
  await expect(page.locator('.hud-paws')).toBeVisible();
  await expect(card.locator('.adopt-btn')).toBeDisabled();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-sahiplendir-sonra.png` });
  expect(page.errors).toEqual([]);
});

test('100 dokunuş başarım bildirimi verir, albümde başarım renkli görünür', async ({ page }, info) => {
  await page.goto('/?debug=1');
  await sceneSettled(page);
  await page.evaluate(() => { for (let i = 0; i < 100; i++) window.__kedi.game.tap(); });
  await expect(page.locator('.toast', { has: page.locator('.ico-trophy') })).toBeVisible();
  await page.locator('#tabs button[data-tab="album"]').tap();
  await expect(page.locator('.ach-card.ach-won[data-id="taps100"]')).toBeVisible();
  await expect(page.locator('.ach-title')).toContainText('1/26');
  await expect(page.locator('.ach-card:not(.ach-won)').first()).toBeVisible();
  await page.locator('.ach-title').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `.superpowers/sdd/2026-12-14-uzun-oyun/task-5-screens/${info.project.name}-basarim.png` });
  expect(page.errors).toEqual([]);
});

test('günlük ödül: ilk açılışta önce dokunma ipucu, 10 dokunuştan sonra pencere; al mırlamayı artırır, yenileyince yok, günü ilerletince yine çıkar', async ({ page }, info) => {
  await page.goto('/?debug=1');
  await expect(page.locator('.tap-hint')).toBeVisible();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  for (let i = 0; i < 10; i++) await tapFloor(page);
  await expect(page.locator('.tap-hint')).toHaveCount(0);
  await expect(page.locator('.modal h2')).toHaveText(/Günlük ödül|Daily reward/);
  await expect(page.locator('.daily-box')).toHaveCount(7);
  await expect(page.locator('.daily-box.today')).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `.superpowers/sdd/2026-12-14-uzun-oyun/task-6-screens/${info.project.name}-gunluk.png` });
  const before = await page.evaluate(() => window.__kedi.game.state.totalEarned);
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  const after = await page.evaluate(() => window.__kedi.game.state.totalEarned);
  expect(after - before).toBeGreaterThanOrEqual(100);
  expect(await page.evaluate(() => window.__kedi.game.state.daily.streak)).toBe(1);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(page.locator('#loading')).toHaveCount(0);
  await page.waitForTimeout(400);
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  // test düğmesi: günü ilerlet -> 2. gün
  await page.locator('#tabs button[data-tab="settings"]').tap();
  await page.locator('.cheat button', { hasText: 'günü ilerlet' }).tap();
  await expect(page.locator('.daily-box.done')).toHaveCount(1);
  await expect(page.locator('.daily-box.today .daily-n')).toHaveText('2');
  expect(page.errors).toEqual([]);
});

test('altın kedi: çağır, panel kapat, dokun, rozet görünür ve /sn ×5', async ({ page }, info) => {
  await page.goto('/?debug=1');
  await sceneSettled(page);
  await page.evaluate(() => { window.__kedi.game.state.items.box = 10; });
  const rateNum = () => page.locator('.hud-rate').textContent().then((t) => Number(t.replace(/[^\d.]/g, '')));
  await expect(page.locator('.hud-frenzy')).toBeHidden();
  await expect.poll(rateNum).toBeGreaterThan(0);
  const before = await rateNum();
  await page.locator('#tabs button[data-tab="settings"]').tap();
  await page.locator('.cheat button', { hasText: 'altın kedi çağır' }).tap();
  await page.locator('#handle').tap(); // paneli kapat
  await sceneSettled(page);
  await expect.poll(() => page.evaluate(() => !!window.__kedi.scene.debugGolden())).toBe(true);
  await page.waitForTimeout(1500); // kenardan içeri girsin
  await page.screenshot({ path: `.superpowers/sdd/2026-12-14-uzun-oyun/task-7-screens/${info.project.name}-altin-kedi.png` });
  let hit = false;
  for (let i = 0; i < 6 && !hit; i++) {
    const p = await page.evaluate(() => window.__kedi.scene.debugGolden());
    if (!p) break;
    const box = await page.locator('#scene').boundingBox();
    const k = box.width / 112;
    await page.touchscreen.tap(box.x + p.x * k, box.y + p.y * k);
    hit = await page.evaluate(() => window.__kedi.game.state.stats.golden === 1);
  }
  expect(hit).toBe(true);
  await expect(page.locator('.hud-frenzy')).toBeVisible();
  // bildirim HUD'un (coşku rozeti dahil) altında çıkar, rozeti örtmez
  await page.waitForTimeout(350); // bildirimin düşme animasyonu (.25 sn) bitsin
  const toast = await page.locator('.toast').first().boundingBox();
  const hud = await page.locator('#hud').boundingBox();
  expect(toast.y).toBeGreaterThanOrEqual(hud.y + hud.height);
  await expect(page.locator('.hud-frenzy')).toHaveText(/×5 · \d+ (sn|s)/);
  await page.waitForTimeout(3200); // bildirim kaybolsun, rozet açıkça görünsün
  await page.screenshot({ path: `.superpowers/sdd/2026-12-14-uzun-oyun/task-7-screens/${info.project.name}-cosku.png` });
  const during = await rateNum();
  expect(during / before).toBeGreaterThan(4.5);
  expect(during / before).toBeLessThan(5.5);
  expect(page.errors).toEqual([]);
});

// ---------- Kedi Sepeti ----------
const SHOTS = '.superpowers/sdd/2026-12-14-kedi-sepeti/task-4-screens';
const openAlbum = (page) => page.locator('#tabs button[data-tab="album"]').tap();
/** Oranları çekirdek modülden alır (Vite geliştirme sunucusu kaynak modülü doğrudan verir). */
const realOdds = (page) => page.evaluate(async () => (await import('/src/core/basket.js')).basketOdds(window.__kedi.game.state));

test('kedi sepeti: bedava aç → açılış katmanı, dokununca kapanır, albümde yeni kart renkli', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.state.basket.pity = 9; g.grantFreeBaskets(1); }); // garanti: yeni cins
  await openAlbum(page);
  const card = page.locator('.basket-card');
  await expect(card.locator('.basket-free')).toHaveText(/\(1\)/);
  await card.locator('.basket-free').tap();
  const ov = page.locator('.basket-overlay');
  await expect(ov).toBeVisible();
  await ov.tap(); // animasyonu atla
  await expect(ov).toHaveClass(/ready/);
  await expect(ov.locator('.bo-status')).toHaveText(/YENİ|NEW/);
  const breed = await page.evaluate(() => window.__kedi.game.state.breeds[1]);
  await ov.tap();
  await expect(ov).toHaveCount(0);
  await expect(page.locator(`.album-card[data-breed="${breed}"]`)).not.toHaveClass(/album-locked/);
  await expect(page.locator(`.album-card[data-breed="${breed}"] .album-stage`)).toHaveText(/Yavru|Baby/);
  await expect(card.locator('.basket-free')).toBeHidden(); // bedava sepet kalmadı
  expect(page.errors).toEqual([]);
});

test('oranlar penceresi basketOdds ile aynı yüzdeleri ve garantiyi gösterir', async ({ page }) => {
  for (const url of ['/', '/?debug=1&purrs=1e9&venue=kafe']) {
    await page.goto(url);
    await sceneSettled(page);
    if (url !== '/') await page.locator('.modal .primary').tap();
    await expect(page.locator('.modal-overlay')).toHaveCount(0);
    await page.evaluate(() => { window.__kedi.game.state.basket.pity = 6; });
    const odds = await realOdds(page);
    await openAlbum(page);
    await page.locator('.basket-odds').tap();
    for (const r of ['yaygin', 'nadir', 'epik', 'efsane']) {
      const row = page.locator(`.odds-row[data-rarity="${r}"]`);
      expect(Number(await row.getAttribute('data-odds'))).toBe(odds[r]);
      const shown = Number((await row.locator('.odds-pct').textContent()).replace(/[%\s]/g, '').replace(',', '.'));
      expect(shown).toBeCloseTo(odds[r] * 100, 1);
    }
    await expect(page.locator('.odds-pity')).toContainText(/4/); // 10 - 6 = 4 sepet
    await page.locator('.modal .primary').tap();
    await expect(page.locator('.modal-overlay')).toHaveCount(0);
  }
  expect(page.errors).toEqual([]);
});

test('mırlama yetmezken ücretli sepet düğmesi devre dışı, yetince açılır', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await openAlbum(page);
  const paid = page.locator('.basket-paid');
  await expect(paid).toBeDisabled();
  await page.evaluate(async () => { const m = await import('/src/core/basket.js'); const g = window.__kedi.game; g.addPurrs(m.basketPrice(g.state) + 1); });
  await expect(paid).toBeEnabled();
  await paid.tap();
  await expect(page.locator('.basket-overlay')).toBeVisible();
  expect(await page.evaluate(() => window.__kedi.game.state.basket.paid)).toBe(1);
  expect(await page.evaluate(() => window.__kedi.game.state.purrs)).toBeGreaterThanOrEqual(0);
  expect(page.errors).toEqual([]);
});

test('hızlı çift dokunuş yalnızca bir sepet açar', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => window.__kedi.game.grantFreeBaskets(3));
  await openAlbum(page);
  await expect(page.locator('.basket-free')).toBeVisible();
  // katman araya girmeden iki kez aynı düğmeye bas
  await page.evaluate(() => { const b = document.querySelector('.basket-free'); b.click(); b.click(); });
  const box = await page.locator('.basket-free').boundingBox().catch(() => null);
  if (box) { await page.touchscreen.tap(box.x + 10, box.y + 10); } // katmanın üstüne düşer: açılış değil, atlama
  await expect(page.locator('.basket-overlay')).toHaveCount(1);
  expect(await page.evaluate(() => window.__kedi.game.state.stats.baskets)).toBe(1);
  expect(await page.evaluate(() => window.__kedi.game.state.basket.free)).toBe(2);
  expect(page.errors).toEqual([]);
});

test('eski kayıt 3 bedava sepeti yalnızca bir kez alır', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('eski-yuklendi')) return;
    sessionStorage.setItem('eski-yuklendi', '1');
    localStorage.setItem('kedi-oyunu-save', JSON.stringify({ version: 2, purrs: 10, totalEarned: 10, breeds: ['sarman', 'siyah', 'tekir'], lastSeen: Date.now() }));
  });
  await page.goto('/');
  await sceneSettled(page);
  await page.locator('.modal .primary').tap(); // hoş geldin penceresi (albümü açar)
  await openAlbum(page);
  await expect(page.locator('.basket-free')).toHaveText(/\(3\)/);
  expect(await page.evaluate(() => window.__kedi.game.state.legacyAdult)).toEqual(['sarman', 'siyah', 'tekir']);
  await expect(page.locator('.album-card[data-breed="siyah"] .album-stage')).toHaveText(/Yetişkin|Adult/);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.reload();
  await sceneSettled(page);
  expect(await page.evaluate(() => window.__kedi.game.state.basket.free)).toBe(3);
  await openAlbum(page);
  await expect(page.locator('.basket-free')).toHaveText(/\(3\)/);
  expect(page.errors).toEqual([]);
});

test('oranlar penceresi en dar ekranda kaydırmadan garantiyi ve Tamam düğmesini gösterir', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=1e15&venue=otel');
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await openAlbum(page);
  await page.locator('.basket-odds').tap();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-oranlar.png` });
  const vh = page.viewportSize().height;
  for (const sel of ['.modal .odds-pity-count', '.modal .primary']) {
    const box = await page.locator(sel).boundingBox();
    expect(box.y + box.height, sel).toBeLessThanOrEqual(vh);
  }
  expect(page.errors).toEqual([]);
});

test('efekt dosyası yüklenemezse kilit açılır, sonraki sepet açılır', async ({ page }) => {
  await page.route('**/fx/manifest.json', (route) => route.fulfill({ status: 404, body: 'yok' }));
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => window.__kedi.game.grantFreeBaskets(2));
  await openAlbum(page);
  await page.locator('.basket-free').tap();
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.stats.baskets)).toBe(1);
  await expect(page.locator('.basket-overlay')).toHaveCount(0); // katman açılamadı
  await page.unroute('**/fx/manifest.json');
  await page.locator('.basket-free').tap(); // kilit kalkmış olmalı
  await expect(page.locator('.basket-overlay')).toBeVisible();
  expect(await page.evaluate(() => window.__kedi.game.state.stats.baskets)).toBe(2);
});

test('sepet ekran görüntüleri: kart, oranlar, her nadirlikte açılış, albüm', async ({ page }, info) => {
  test.setTimeout(60_000);
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${info.project.name}-${name}.png` });
  await page.goto('/?debug=1&purrs=1e15&venue=otel');
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await page.evaluate(() => {
    const s = window.__kedi.game.state;
    s.purrs = 0; // ücretli düğme devre dışı görünsün
    s.breeds = ['sarman', 'siyah', 'tekir', 'siyam', 'sfenks', 'lila'];
    s.stars = { sarman: 5, siyah: 3, tekir: 1, siyam: 0, sfenks: 2, lila: 4 };
    s.basket.pity = 7;
    window.__kedi.game.grantFreeBaskets(2);
  });
  await openAlbum(page);
  await page.waitForTimeout(400);
  await shot('album-sepet');
  await page.locator('.album-grid').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await shot('album-izgara');
  await page.locator('.basket-card').scrollIntoViewIfNeeded();
  await page.locator('.basket-odds').tap();
  await page.waitForTimeout(400);
  await shot('oranlar');
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  // her nadirlik: o cins dışındaki her şeye sahip ol + garanti → hedef cins kesin çıkar
  for (const [rarity, breed] of [['yaygin', 'krem'], ['nadir', 'rusmavisi'], ['epik', 'gece'], ['efsane', 'kraliyet']]) {
    await page.evaluate((b) => {
      const g = window.__kedi.game;
      const all = ['sarman', 'siyah', 'tekir', 'kizil', 'siyam', 'krem', 'beyaz', 'sfenks', 'cikolata', 'rusmavisi', 'duman', 'lila', 'altin', 'gece', 'bulut', 'kraliyet', 'inci'];
      g.state.breeds = all.filter((x) => x !== b);
      g.state.basket.pity = 9;
      g.grantFreeBaskets(1);
    }, breed);
    await page.locator('.basket-free').tap();
    const ov = page.locator('.basket-overlay');
    await page.waitForTimeout(1000); // ikinci sallanma
    if (rarity === 'yaygin') await shot('acilis-sallanma');
    await expect(ov).toHaveClass(/ready/, { timeout: 5000 });
    await expect(ov.locator('.bo-rarity')).toHaveAttribute('data-rarity', rarity);
    if (rarity === 'efsane') { await page.waitForTimeout(100); await shot('acilis-efsane-parlama'); }
    await page.waitForTimeout(1100); // patlama bitsin, kedi görünsün
    await shot(`acilis-${rarity}`);
    await ov.tap();
    await expect(ov).toHaveCount(0);
  }
  // büyüme ve iade sonuçları (yalnızca geliştirme kancası: gösterim, durum değişmez)
  for (const [name, roll] of [['buyudu', { breed: 'siyah', rarity: 'yaygin', isNew: false, stars: 4, refund: 0 }],
    ['iade', { breed: 'sarman', rarity: 'yaygin', isNew: false, stars: 5, refund: 12345 }]]) {
    await page.evaluate((r) => window.__kedi.showOpening(r), roll);
    const ov = page.locator('.basket-overlay');
    await ov.tap();
    await expect(ov).toHaveClass(/ready/);
    await page.waitForTimeout(500);
    await shot(`acilis-${name}`);
    await ov.tap();
    await expect(ov).toHaveCount(0);
  }
  await page.locator('.album-grid').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await shot('album-izgara-dolu');
  expect(page.errors).toEqual([]);
});

// ---- ücretsiz sepet bildirimleri, hoş geldin penceresi, albüm rozeti ----
const FINAL_SHOTS = '.superpowers/sdd/2026-12-14-kedi-sepeti/final-screens';
/** Sepet öncesi bir kayıt: `basket` alanı yok → bir kerelik hoş geldin + 3 bedava sepet. */
const oldSave = () => {
  const s = { version: 2, purrs: 50, totalEarned: 50, lifetimeEarned: 50, items: {}, tapLevel: 0, venue: 'sokak', breeds: ['sarman', 'siyah'], kittens: [], grownCats: 0, lastSeen: Date.now(), settings: { sound: false, lang: null } };
  if (!localStorage.getItem('kedi-oyunu-save')) localStorage.setItem('kedi-oyunu-save', JSON.stringify(s)); // yeniden yüklemede ezme
};

test('eski kayıtta hoş geldin penceresi bir kez çıkar, düğme albümü açar; yeniden yüklenince çıkmaz', async ({ page }, info) => {
  await page.addInitScript(oldSave);
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0);
  await expect(page.locator('.modal h2')).toHaveText(/Kedi Sepeti geldi!|Kitty Basket is here!/);
  await expect(page.locator('.modal p').first()).toContainText('3');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${FINAL_SHOTS}/${info.project.name}-hosgeldin.png` });
  await page.locator('.modal .primary').tap();
  await expect(page.locator('#tab-album')).toHaveClass(/active/);
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await expect(page.locator('#tabs button[data-tab="album"] .tab-badge')).toHaveText('3');
  await page.screenshot({ path: `${FINAL_SHOTS}/${info.project.name}-rozet.png` });
  await page.evaluate(() => window.__kedi.game.save(Date.now()));
  await page.reload();
  await expect(page.locator('#loading')).toHaveCount(0);
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  expect(page.errors).toEqual([]);
});

test('bedava sepet hediyesi bildirimle duyurulur, rozet canlı güncellenir', async ({ page }, info) => {
  await page.goto('/');
  await sceneSettled(page);
  await expect(page.locator('#tabs .tab-badge')).toHaveCount(0);
  await page.evaluate(() => { const g = window.__kedi.game; g.state.stats.golden = 4; g.golden(g.state.lastSeen); });
  await expect(page.locator('.toast', { hasText: /bedava Kedi Sepeti|free Kitty Basket/ })).toBeVisible();
  await expect(page.locator('#tabs button[data-tab="album"] .tab-badge')).toHaveText('1');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${FINAL_SHOTS}/${info.project.name}-bildirim.png` });
  expect(page.errors).toEqual([]);
});

// ---- eşya görünümleri: kademe ikonları, kutlama ----
const SHOTS2 = 'docs/ekranlar';
const rowIcon = (page, id = 'bowl') => page.locator('#tab-items .row-icon').first();

test('geliştirme: bildirim ve ikon kademe 1e geçer, karttaki şimdiki → sonraki ikonlar görünür', async ({ page }, info) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.state.items.bowl = 10; g.addPurrs(1000); });
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl\.png$/);
  const card = page.locator('.upgrade-row');
  await expect(card.locator('.upgrade-art img')).toHaveCount(2);
  await expect(card.locator('.upgrade-art img').nth(1)).toHaveAttribute('src', /bowl-t1\.png$/);
  await page.screenshot({ path: `${SHOTS2}/${info.project.name}-esya-gelistirme-karti.png` });
  await card.locator('.row-buy').tap();
  await expect(page.locator('.toast .toast-item')).toHaveAttribute('src', /bowl-t1\.png$/);
  await expect(page.locator('.toast', { has: page.locator('.toast-item') })).toContainText(/(Mama Kabı|Food Bowl)/);
  await page.waitForTimeout(120); // zıplamanın tepesi
  await page.screenshot({ path: `${SHOTS2}/${info.project.name}-esya-kutlama.png` });
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl-t1\.png$/);
  expect(page.errors).toEqual([]);
});

test('kademe 4 kayıt: ikon t4, geliştirme kartı yok, t5 isteği yok', async ({ page }, info) => {
  const reqs = [];
  page.on('request', (r) => reqs.push(r.url()));
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; Object.assign(g.state.items, { bowl: 100, box: 1 }); Object.assign(g.state.upgrades, { bowl: 4 }); g.state.purrs = 0; g.state.lifetimeEarned = 0; g.state.totalEarned = 0; g.save(Date.now()); });
  await page.reload();
  await sceneSettled(page);
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl-t4\.png$/);
  await expect(page.locator('.upgrade-row')).toHaveCount(0);
  await page.waitForTimeout(3500); // bildirimler kaybolsun
  await page.screenshot({ path: `${SHOTS2}/${info.project.name}-esya-kademe4.png` });
  expect(reqs.filter((u) => /-t5\.png/.test(u))).toEqual([]);
  expect(page.errors).toEqual([]);
});

test('sahiplendirince eşya ikonu kademe 0a döner', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.state.items.bowl = 100; g.state.upgrades.bowl = 4; g.state.lifetimeEarned = 1e12; g.addPurrs(1); });
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl-t4\.png$/);
  await page.evaluate(() => window.__kedi.game.adopt(Date.now()));
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl\.png$/);
});

test('kademe görseli 404 verirse mağaza, kart ve bildirim ikonu kademe 0a düşer', async ({ page }) => {
  await page.route('**/items/bowl-t1.png*', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.state.items.bowl = 10; g.addPurrs(1000); });
  const ok = (loc) => loc.evaluate((i) => i.complete && i.naturalWidth > 0);
  const card = page.locator('.upgrade-row');
  const next = card.locator('.upgrade-art img').nth(1);
  await expect(next).toHaveAttribute('src', /items\/bowl\.png$/); // t1 yok: karttaki "sonraki" tier 0 görseline düştü
  await expect.poll(() => ok(next)).toBe(true);
  await card.locator('.row-buy').tap();
  const toastIcon = page.locator('.toast .toast-item');
  await expect(toastIcon).toHaveAttribute('src', /items\/bowl\.png$/);
  await expect.poll(() => ok(toastIcon)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.upgrades.bowl)).toBe(1);
  // mağaza satırı t1 ister, 404 alır, tier 0a düşer ve her güncellemede yeniden istemez
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl\.png$/);
  await expect.poll(() => ok(rowIcon(page))).toBe(true);
  await page.waitForTimeout(1500);
  await expect(rowIcon(page)).toHaveAttribute('src', /items\/bowl\.png$/);
});

// ---- geliştirme kartı: okunur ikonlar, taşmayan ad; bildirim ikon aralığı ----
const FINAL = '.superpowers/sdd/2026-12-14-esya-gorunumleri/final-screens';

test('geliştirme kartı: uzun adlar taşmaz, kademe ikonları okunur boyda; ★ bildirimi rakama yapışmaz', async ({ page }, info) => {
  await page.goto('/?debug=1&venue=otel');
  await sceneSettled(page);
  await page.locator('.modal .primary').tap();
  // otelde yalnızca otelin eşyaları geliştirilir: kademe 0→1 (kase), 2→3 (sütun), 3→4 (çay seti) + yumak, ağaç
  const TIERS = { bowl_otel: 0, scratcher_otel: 2, espresso_otel: 3, yarn_otel: 0, cattree_otel: 1 };
  for (const [id, tier] of Object.entries(TIERS)) {
    await page.evaluate(([id, tier]) => {
      const g = window.__kedi.game;
      for (const k of Object.keys(g.state.items)) delete g.state.items[k];
      for (const k of Object.keys(g.state.upgrades)) delete g.state.upgrades[k];
      g.state.items[id] = 100;
      if (tier) g.state.upgrades[id] = tier;
      g.addPurrs(1e15);
    }, [id, tier]);
    // mekân açılış penceresi çıkarsa kapat
    const ok = page.locator('.modal .primary');
    await ok.waitFor({ timeout: 1000 }).then(() => ok.tap()).catch(() => {});
    await expect(page.locator('.modal-overlay')).toHaveCount(0);
    const card = page.locator(`.upgrade-row[data-item="${id}"]`);
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    const m = await card.evaluate((c) => {
      const name = c.querySelector('.row-name');
      const imgs = [...c.querySelectorAll('.upgrade-art img')].map((im) => ({ w: im.getBoundingClientRect().width, nw: im.naturalWidth }));
      const wraps = [...c.querySelectorAll('.row-icon-wrap')].map((w) => ({ sw: w.scrollWidth, cw: w.clientWidth, sh: w.scrollHeight, ch: w.clientHeight }));
      return { nameOver: name.scrollWidth > name.clientWidth, cardOver: c.scrollWidth > c.clientWidth, imgs, wraps };
    });
    expect(m.nameOver, `${id} adı taşıyor`).toBe(false);
    expect(m.cardOver, `${id} kartı taşıyor`).toBe(false);
    for (const w of m.wraps) { expect(w.sw).toBeLessThanOrEqual(w.cw); expect(w.sh).toBeLessThanOrEqual(w.ch); } // ikon kutudan taşmaz
    for (const im of m.imgs) expect(Number.isInteger(im.w / im.nw), `${id} tam sayı katı`).toBe(true); // keskin piksel
    // küçük eşyalar (kâse, yumak) en az 2× büyür
    if (id === 'bowl_otel' || id === 'yarn_otel') expect(m.imgs[0].w / m.imgs[0].nw).toBeGreaterThanOrEqual(2);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${FINAL}/${info.project.name}-kart-${id}.png` });
  }
  // ★ bildirimi: öndeki ikon kenar boşluksuz, yazı içindeki ★ rakamdan ayrık
  await page.waitForTimeout(3000); // eski bildirimler gitsin
  await page.evaluate(() => window.__kedi.showToast('Şarman ★1 · Sepet', 'basket'));
  const toast = page.locator('.toast').last();
  const mg = await toast.evaluate((t) => ({
    lead: getComputedStyle(t.querySelector(':scope > .ico')).marginLeft,
    inline: getComputedStyle(t.querySelector('span .ico')).marginRight,
  }));
  expect(mg.lead).toBe('0px');
  expect(mg.inline).toBe('3px');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${FINAL}/${info.project.name}-sepet-bildirimi.png` });
  await page.evaluate(() => window.__kedi.showToast('Başarım kazanıldı: Mama Kabı Ustası', 'trophy'));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${FINAL}/${info.project.name}-basarim-bildirimi.png` });
  expect(page.errors).toEqual([]);
});

/** Sahne pikselini (venues.json koordinatı) ekran koordinatına çevirir. */
async function scenePoint(page, sx, sy) {
  await sceneSettled(page);
  const box = await page.locator('#scene').boundingBox();
  return { x: box.x + sx * (box.width / 112), y: box.y + sy * (box.height / 320) };
}
async function buyBowl(page) {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(15); g.buy('bowl'); });
  const slot = await page.evaluate(() => window.__kedi.slot('bowl'));
  return { slot, start: await page.evaluate(() => window.__kedi.game.state.purrs) };
}

test('eşyaya basılı tutup sürükleyince yeni yerinde kalır, mırlama vermez', async ({ page }) => {
  const { slot, start } = await buyBowl(page);
  const from = await scenePoint(page, slot.x, slot.y - 3);
  const to = await scenePoint(page, slot.x + 30, slot.y - 6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  const placed = await page.evaluate(() => window.__kedi.game.state.placements.sokak?.bowl);
  expect(placed.x).toBeGreaterThan(slot.x + 20);
  // kap saniyede ~0,1 üretir; dokunuş mırlaması (1) gelmediyse fark 1'in altında kalır
  expect(await page.evaluate(() => window.__kedi.game.state.purrs) - start).toBeLessThan(0.9);
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.reload();
  await sceneSettled(page);
  expect(await page.evaluate(() => window.__kedi.slot('bowl'))).toEqual(placed);
  expect(page.errors).toEqual([]);
});

test('eşyaya hızlı dokunuşlar eşyayı kaldırmaz, her biri mırlama verir', async ({ page }) => {
  const { slot, start } = await buyBowl(page);
  const p = await scenePoint(page, slot.x, slot.y - 3);
  for (let i = 0; i < 5; i++) await page.touchscreen.tap(p.x, p.y);
  // her dokunuş 1 mırlama; kapın pasif üretimi (~0,1/sn) birin altında kalır
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.purrs).then((v) => Math.floor(v - start))).toBe(5);
  expect(await page.evaluate(() => window.__kedi.game.state.placements)).toEqual({});
  expect(page.errors).toEqual([]);
});

test('ayarlardan eşya yerleri sıfırlanır', async ({ page }) => {
  await buyBowl(page);
  await page.evaluate(() => window.__kedi.game.moveItem('bowl', { x: 30, y: 190 }, 12));
  await page.locator('#tabs button[data-tab="settings"]').tap();
  await page.locator('.layout-reset').tap();
  expect(await page.evaluate(() => window.__kedi.game.state.placements.sokak)).toBeUndefined();
  expect(page.errors).toEqual([]);
});

test('kedi kaseye gidip yemek yer, kutunun üstüne çıkar', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(1e4); g.buy('bowl'); g.buy('box'); });
  await page.waitForTimeout(3000); // kedi zemine insin
  await page.evaluate(() => window.__kedi.scene.forceInteract('bowl'));
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugInteract()[0]), { timeout: 15000 })
    .toMatchObject({ item: 'bowl', phase: 'atItem', anim: 'eat' });
  const [cat] = await page.evaluate(() => window.__kedi.scene.debugInteract());
  const bowl = await page.evaluate(() => window.__kedi.slot('bowl'));
  expect(Math.abs(cat.x - bowl.x)).toBeLessThan(16);
  // kase taşınınca kedi bırakır
  await page.evaluate(() => window.__kedi.game.moveItem('bowl', { x: 20, y: 190 }, 12));
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugInteract().length)).toBe(0);
  await page.evaluate(() => window.__kedi.scene.forceInteract('box'));
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugInteract()[0]), { timeout: 15000 })
    .toMatchObject({ item: 'box', phase: 'perched', anim: 'sit' });
  const top = await page.evaluate(() => window.__kedi.scene.debugInteract()[0].y);
  const box = await page.evaluate(() => window.__kedi.slot('box'));
  expect(top).toBeLessThan(box.y - 8); // kutunun üstünde, zeminde değil
  expect(page.errors).toEqual([]);
});

test('kedi yumakla oynar, yumak yuvarlanıp yeni yerinde kalır', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(1e4); g.buy('yarn'); });
  await page.waitForTimeout(3000);
  const before = await page.evaluate(() => window.__kedi.slot('yarn'));
  await page.evaluate(() => window.__kedi.scene.forceInteract('yarn'));
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.placements.sokak?.yarn), { timeout: 25000 }).toBeTruthy();
  const after = await page.evaluate(() => window.__kedi.game.state.placements.sokak.yarn);
  expect(Math.abs(after.x - before.x)).toBeGreaterThanOrEqual(5);
  expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(11);
  expect(page.errors).toEqual([]);
});

/** Sahneye sentetik işaretçi olayı (çoklu dokunuş için pointerId ile). */
async function ptr(page, type, id, x, y) {
  await page.locator('#scene').evaluate((n, [type, id, x, y]) => n.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, isPrimary: id === 1, pointerType: 'touch' })), [type, id, x, y]);
}

test('iki parmak: biri eşyada beklerken diğeri dokununca iki mırlama gelir; kayan dokunuş da mırlama verir', async ({ page }) => {
  const { slot, start } = await buyBowl(page);
  const p = await scenePoint(page, slot.x, slot.y - 3);
  const q = await scenePoint(page, 60, 175);
  await ptr(page, 'pointerdown', 1, p.x, p.y);
  await ptr(page, 'pointerdown', 2, q.x, q.y);
  await ptr(page, 'pointermove', 2, q.x + 30, q.y);
  await ptr(page, 'pointerup', 2, q.x + 30, q.y);
  await ptr(page, 'pointerup', 1, p.x, p.y);
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.purrs).then((v) => Math.floor(v - start))).toBe(2);
  await ptr(page, 'pointerdown', 3, p.x, p.y);
  await ptr(page, 'pointermove', 3, p.x + 8, p.y);
  await ptr(page, 'pointerup', 3, p.x + 8, p.y);
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.purrs).then((v) => Math.floor(v - start))).toBe(3);
  expect(await page.evaluate(() => window.__kedi.game.state.placements)).toEqual({});
  expect(page.errors).toEqual([]);
});

test('bir eşya taşınınca başka eşyadaki kedi yerinde kalır; gidilen eşya taşınınca kedi havaya zıplamaz', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(1e4); g.buy('box'); g.buy('bowl'); });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__kedi.scene.forceInteract('box'));
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugInteract()[0]?.phase), { timeout: 15000 }).toBe('perched');
  await page.evaluate(() => window.__kedi.game.moveItem('bowl', { x: 30, y: 195 }, 12));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__kedi.scene.debugInteract()[0]?.phase)).toBe('perched');
  // kutu taşınınca kedi iner; yeniden giderken kutu yine taşınırsa eski yere zıplamaz
  await page.evaluate(() => window.__kedi.game.moveItem('box', { x: 80, y: 195 }, 34));
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugInteract().length), { timeout: 5000 }).toBe(0);
  await page.evaluate(() => window.__kedi.scene.forceInteract('box'));
  expect(await page.evaluate(() => window.__kedi.scene.debugInteract()[0]?.phase)).toBe('toPerch');
  await page.evaluate(() => window.__kedi.game.moveItem('box', { x: 30, y: 195 }, 34));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__kedi.scene.debugInteract())).toEqual([]);
  expect(page.errors).toEqual([]);
});

async function dragTo(page, from, to, { hold = 700, beforeUp } = {}) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(hold);
  await page.mouse.move(to.x, to.y, { steps: 6 });
  if (beforeUp) await beforeUp();
  await page.mouse.up();
}

test('geliştirilmiş eşya kenara bırakılınca güncel genişliğiyle sahnede kalır', async ({ page }) => {
  const { slot } = await buyBowl(page);
  await page.evaluate(() => { window.__kedi.game.state.upgrades.bowl = 4; });
  const w = await page.evaluate(() => window.__kedi.scene.itemWidth('bowl'));
  expect(w).toBeGreaterThan(12);
  await dragTo(page, await scenePoint(page, slot.x, slot.y - 3), await scenePoint(page, 200, slot.y));
  const placed = await page.evaluate(() => window.__kedi.game.state.placements.sokak.bowl);
  expect(placed.x).toBe(112 - Math.ceil(w / 2));
});

test('kenardaki yumak içeri doğru yuvarlanır', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(1e4); g.buy('yarn'); g.moveItem('yarn', { x: 0, y: 195 }, window.__kedi.scene.itemWidth('yarn')); });
  const edge = await page.evaluate(() => window.__kedi.slot('yarn'));
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__kedi.scene.forceInteract('yarn'));
  await expect.poll(() => page.evaluate(() => window.__kedi.slot('yarn').x), { timeout: 25000 }).toBeGreaterThan(edge.x + 4);
  expect(page.errors).toEqual([]);
});

test('sürüklerken oyun sıfırlanırsa eşya yeni oyuna konmaz', async ({ page }) => {
  const { slot } = await buyBowl(page);
  await dragTo(page, await scenePoint(page, slot.x, slot.y - 3), await scenePoint(page, slot.x + 20, slot.y), {
    beforeUp: () => page.evaluate(() => window.__kedi.game.reset(Date.now())),
  });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__kedi.game.state.placements)).toEqual({});
  expect(page.errors).toEqual([]);
});

test('mekân satırı: para yetmezken kapalı, ödenince bahçeye taşınır', async ({ page }, info) => {
  await page.goto('/');
  await sceneSettled(page);
  const row = page.locator('.venue-row');
  await expect(row.locator('.row-name')).toHaveText(/Arka Bahçe|Backyard/);
  await expect(row.locator('.row-buy')).toBeDisabled();
  await page.evaluate(() => window.__kedi.game.addPurrs(3e4));
  await expect(row.locator('.row-buy')).toBeEnabled();
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-mekan-satiri.png` });
  await row.locator('.row-buy').tap();
  await expect(page.locator('.modal h2')).toHaveText(/Arka Bahçe|Backyard/);
  expect(await page.evaluate(() => window.__kedi.game.state.venue)).toBe('bahce');
  expect(await page.evaluate(() => window.__kedi.game.state.purrs)).toBeLessThan(5100);
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.venue-row .row-name')).toHaveText(/Kedi Kafe|Cat Caf/);
  expect(page.errors).toEqual([]);
});

test('eşya duvara konamaz, yol başlangıcına kadar konur; kedi oradaki kaseye gider', async ({ page }) => {
  const { slot } = await buyBowl(page);
  await dragTo(page, await scenePoint(page, slot.x, slot.y - 3), await scenePoint(page, slot.x, 120)); // duvar
  expect((await page.evaluate(() => window.__kedi.game.state.placements.sokak.bowl)).y).toBe(173);
  const now = await page.evaluate(() => window.__kedi.slot('bowl'));
  await dragTo(page, await scenePoint(page, now.x, now.y - 3), await scenePoint(page, 40, 300)); // yolun ortası
  const placed = await page.evaluate(() => window.__kedi.game.state.placements.sokak.bowl);
  expect(placed.y).toBe(246);
  await page.locator('#handle').tap(); // panel kapalı: yol kenarı görünsün
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__kedi.scene.forceInteract('bowl'));
  await expect.poll(() => page.evaluate(() => window.__kedi.scene.debugInteract()[0]), { timeout: 20000 })
    .toMatchObject({ item: 'bowl', phase: 'atItem', anim: 'eat' });
  const cat = await page.evaluate(() => window.__kedi.scene.debugInteract()[0]);
  expect(Math.abs(cat.y - placed.y)).toBeLessThan(4);
  expect(page.errors).toEqual([]);
});

test('dokunurken anlık dokunuş mırlaması görünür, hıza göre artar, bırakınca kaybolur', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  const line = page.locator('.hud-taprate');
  await expect(line).toBeHidden();
  const value = async () => Number((await line.textContent()).replace(/[^\d.,]/g, '').replace(',', '.'));
  for (let i = 0; i < 3; i++) { await tapFloor(page); await page.waitForTimeout(400); }
  await expect(line).toBeVisible();
  const slow = await value();
  for (let i = 0; i < 12; i++) await tapFloor(page);
  const fast = await value();
  expect(fast).toBeGreaterThan(slow);
  await expect(line).toBeHidden({ timeout: 4000 });
  expect(page.errors).toEqual([]);
});

test('kediler yolun başladığı yere kadar dolaşır, yola çıkmaz', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.evaluate(() => { const g = window.__kedi.game; g.grantFreeBaskets(4); for (let i = 0; i < 4; i++) g.openBasket('free'); });
  let maxY = 0;
  for (let i = 0; i < 40; i++) {
    const ys = await page.evaluate(() => window.__kedi.scene.debugCats().filter((c) => !c.phase).map((c) => c.y));
    for (const y of ys) { expect(y).toBeLessThanOrEqual(246.01); maxY = Math.max(maxY, y); }
    if (maxY > 215) break;
    await page.waitForTimeout(500);
  }
  expect(maxY).toBeGreaterThan(215); // eski alan 196'da bitiyordu
  expect(page.errors).toEqual([]);
});

test('kediyi yalnızca doğrudan üstüne dokununca sevilir; boş yere dokunuş kediyi oynatmaz', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  const cat = () => page.evaluate(() => window.__kedi.scene.debugCats()[0]);
  const reacts = () => page.evaluate(() => window.__kedi.scene.debugReacts());
  await page.locator('#handle').tap(); // panel kapalı: kedinin tamamı görünsün
  await sceneSettled(page);
  await expect.poll(async () => (await cat()).phase === null).toBe(true); // kedi zeminde
  const c0 = await cat();
  const empty = await scenePoint(page, c0.x > 56 ? c0.x - 36 : c0.x + 36, c0.y - 6); // sahne ekrandan geniş: kedinin yanına
  for (let i = 0; i < 5; i++) await page.touchscreen.tap(empty.x, empty.y);
  expect(await reacts()).toBe(0); // boş yer kediyi oynatmaz
  expect(await page.evaluate(() => window.__kedi.game.state.stats.taps)).toBe(5); // ama mırlama verir
  const c1 = await cat();
  const on = await scenePoint(page, c1.x, c1.y - 8);
  await page.touchscreen.tap(on.x, on.y);
  await expect.poll(reacts).toBe(1);
});

test('panel: açık sekmeye yeniden dokununca kapanır, tutamaktan sürükleyince açılıp kapanır', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  const app = page.locator('#app');
  await page.locator('#tabs button[data-tab="items"]').click();
  await expect(app).toHaveClass(/collapsed/);
  await page.locator('#tabs button[data-tab="items"]').click();
  await expect(app).not.toHaveClass(/collapsed/);
  await page.locator('#tabs button[data-tab="album"]').click(); // başka sekme: açık kalır
  await expect(app).not.toHaveClass(/collapsed/);
  const h = await page.locator('#handle').boundingBox();
  const drag = async (dy) => {
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + (dy * i) / 5);
    await page.mouse.up();
  };
  await drag(150);
  await expect(app).toHaveClass(/collapsed/);
  const h2 = await page.locator('#handle').boundingBox();
  Object.assign(h, h2);
  await drag(-150);
  await expect(app).not.toHaveClass(/collapsed/);
});

test('zindan: sokakta gizli; bahçede açılır, eğit, eşya tak, tur tur dövüş, ganimetle dön', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  const tab = page.locator('#tabs button[data-tab="dungeon"]');
  await expect(tab).toBeHidden();
  await page.evaluate(() => { const g = window.__kedi.game; g.addPurrs(1e6); g.moveVenue(); });
  await page.locator('.modal-overlay button').last().click(); // mekân penceresi
  await expect(tab).toBeVisible();
  await expect(tab.locator('.tab-badge')).toHaveText('!');
  await tab.click();
  await expect(page.locator('#tab-dungeon')).toHaveClass(/active/);
  await expect(tab.locator('.tab-badge')).toHaveCount(0);
  await page.locator('.dg-train').click();
  await expect.poll(() => page.evaluate(() => window.__kedi.game.state.dungeon.xp.sarman)).toBe(10); // seviye 2
  // güç kaynakları açılır; tek kedi varken değiştir açıklama gösterir
  await page.locator('.dg-statbtn').click();
  await expect(page.locator('.dg-sources')).toBeVisible();
  await page.locator('.dg-pick').click();
  await expect(page.locator('.dg-note')).toBeVisible();
  // çantaya bir pençelik koy, tak: saldırı artar
  const atk0 = await page.locator('.dg-s.atk').textContent();
  await page.evaluate(() => { const d = window.__kedi.game.state.dungeon; d.items.push({ id: 1, slot: 'pencelik', rarity: 'epik', value: 3 }); d.nextItem = 2; });
  await page.locator('.dg-slot[data-slot="pencelik"]').click();
  await page.locator('.dg-item[data-item="1"] .dg-equip').click();
  await expect(page.locator('.dg-s.atk')).not.toHaveText(atk0);
  await expect(page.locator('.dg-slot[data-slot="pencelik"]')).toContainText('+3');
  await page.locator('.dg-zone[data-zone="bodrum"] .dg-enter').click();
  await expect(page.locator('.dungeon-overlay')).toBeVisible();
  await expect(page.locator('.dg-intent')).toBeVisible();
  const before = await page.evaluate(() => window.__kedi.game.state.purrs);
  await page.locator('.dg-act[data-action="pence"]').click();
  await page.locator('.dg-auto').click(); // kalan turları otomatik oynar, kat bitince durur
  await page.locator('.dg-next').click({ timeout: 20000 });
  await expect(page.locator('.dg-title')).toContainText('2/10');
  await page.locator('.dg-leave').click();
  await page.locator('.dg-ok').click();
  await expect(page.locator('.dungeon-overlay')).toHaveCount(0);
  const s = await page.evaluate(() => { const st = window.__kedi.game.state; return { purrs: st.purrs, d: st.dungeon }; });
  expect(s.purrs).toBeGreaterThan(before);
  expect(s.d.run).toBe(null);
  expect(s.d.best.bodrum).toBe(1);
  expect(s.d.energy).toBe(2);
  expect(page.errors).toEqual([]);
});

test('albümde kediye dokunup isim değiştirilir, vazgeçince değişmez', async ({ page }) => {
  await page.goto('/');
  await sceneSettled(page);
  await page.locator('#tabs button[data-tab="album"]').click();
  const card = page.locator('.album-owned[data-breed="sarman"]');
  await card.click();
  await page.locator('.rename-input').fill('  Benim   Kedim  ');
  await page.locator('.modal .primary').click();
  await expect(card.locator('.album-name')).toContainText('Benim Kedim');
  expect(await page.evaluate(() => window.__kedi.game.state.names.sarman)).toBe('Benim Kedim');
  await card.click();
  await page.locator('.rename-input').fill('Başka');
  await page.locator('.modal .secondary').click();
  await expect(card.locator('.album-name')).toContainText('Benim Kedim');
  expect(page.errors).toEqual([]);
});

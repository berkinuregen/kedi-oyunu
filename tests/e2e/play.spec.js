import { test, expect } from '@playwright/test';

const count = (page) => page.locator('.hud-count').textContent().then(Number);
/** Kedilerin dolaştığı zemine dokun (sahne pikseli y≈105, dükkân panelinin üstü). */
async function tapFloor(page) {
  const scene = page.locator('#scene');
  const box = await scene.boundingBox();
  const vw = page.viewportSize().width;
  await scene.tap({ position: { x: vw / 2 - box.x, y: box.height * (105 / 240) } });
}

test.beforeEach(async ({ page }) => {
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

test('15 mırlamayla kap alınır ve yenilemeden sonra durur', async ({ page }) => {
  await page.goto('/');
  for (let i = 0; i < 16; i++) await tapFloor(page);
  await page.locator('.row').nth(1).locator('.row-buy').tap();
  await expect(page.locator('.row').nth(1).locator('.row-owned')).toHaveText('x1');
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.reload();
  await expect(page.locator('.row').nth(1).locator('.row-owned')).toHaveText('x1');
  expect(page.errors).toEqual([]);
});

test('bahçe açılınca taşınma penceresi çıkar', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=1e6');
  await expect(page.locator('.modal h2')).toHaveText(/Arka Bahçe|Backyard/);
  await page.screenshot({ path: `docs/ekranlar/${info.project.name}-bahce-acildi.png` });
  await page.locator('.modal .primary').tap();
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
  await expect(page.locator('.row.locked')).toHaveCount(2); // yalnızca kafe eşyaları kilitli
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
  await page.goto('/?debug=1&purrs=1e6');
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
  await page.locator('#handle').tap();
  await expect.poll(panelH).toBeLessThan(2);
  await page.locator('#tabs button[data-tab="items"]').tap();
  await expect.poll(panelH).toBeGreaterThan(150);
});

test('eşya satırları ne işe yaradığını yazar', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.row').nth(1).locator('.row-effect')).toHaveText(/\+0\.1/);
  await expect(page.locator('.row').nth(0).locator('.row-effect')).toHaveText(/\+1 → \+2/);
});

test('hiçbir satır ya da buton taşmaz', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=1e15&venue=kafe');
  await page.locator('.modal .primary').tap();
  for (const tab of ['items', 'album', 'settings']) {
    await page.locator(`#tabs button[data-tab="${tab}"]`).tap();
    const overflow = await page.evaluate(() => [...document.querySelectorAll('.row, .row-buy, .setting, .album-card, #tabs button, #hud')]
      .filter((n) => n.offsetParent && n.scrollWidth > n.clientWidth + 1).map((n) => n.className || n.id));
    expect(overflow, tab).toEqual([]);
    await page.screenshot({ path: `docs/ekranlar/${info.project.name}-${tab}.png` });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

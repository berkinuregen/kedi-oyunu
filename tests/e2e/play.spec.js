import { test, expect } from '@playwright/test';

const count = (page) => page.locator('.hud-count').textContent().then(Number);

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
  const scene = page.locator('#scene');
  const box = await scene.boundingBox();
  for (let i = 0; i < 20; i++) await scene.tap({ position: { x: box.width * 0.3, y: box.height * 0.85 } });
  await expect.poll(() => count(page)).toBeGreaterThanOrEqual(20);
});

test('15 mırlamayla kap alınır ve yenilemeden sonra durur', async ({ page }) => {
  await page.goto('/');
  const scene = page.locator('#scene');
  for (let i = 0; i < 16; i++) await scene.tap();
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

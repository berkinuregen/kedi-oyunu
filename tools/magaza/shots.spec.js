// Ham mağaza görüntüleri: tools/magaza/ham/<dil>-<sahne>.png
import { test, expect } from '@playwright/test';

async function settled(page) {
  await expect(page.locator('#loading')).toHaveCount(0);
  const y = () => page.locator('#scene').evaluate((n) => Math.round(n.getBoundingClientRect().y));
  let prev = null;
  await expect.poll(async () => { const v = await y(); const same = v === prev; prev = v; return same; }, { intervals: [150] }).toBe(true);
}
async function closeModals(page) {
  for (let i = 0; i < 3; i++) {
    const b = page.locator('.modal .primary');
    if (!(await b.count())) break;
    await b.first().tap();
    await page.waitForTimeout(300);
  }
}
const HIDE = '.tap-hint,#toasts,.toast{display:none!important}';
const shot = (page, info, name) => page.screenshot({ path: `tools/magaza/ham/${info.project.name}-${name}.png` });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.__skipDaily = true; });
});

const SCENES = [
  ['1-sokak', '/?debug=1&purrs=40&items=2&breeds=siyah,tekir'],
  ['2-bahce', '/?debug=1&purrs=5e4&venue=bahce&items=3&kittens=2&breeds=siyah,tekir,beyaz,krem'],
  ['3-kafe', '/?debug=1&purrs=2e6&venue=kafe&items=4&kittens=2&breeds=siyam,cikolata,rusmavisi,altin'],
  ['4-cati', '/?debug=1&purrs=5e8&venue=cati&items=5&kittens=3&breeds=gece,bulut,tekir,lila'],
  ['5-otel', '/?debug=1&purrs=5e11&venue=otel&items=6&kittens=3&breeds=kraliyet,inci,altin,beyaz,siyam'],
];
for (const [name, url] of SCENES) {
  test(name, async ({ page }, info) => {
    await page.goto(url);
    await settled(page);
    await closeModals(page);
    await page.addStyleTag({ content: HIDE });
    await page.waitForTimeout(2500); // kediler dolaşsın
    await shot(page, info, name);
  });
}

test('6-album', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=5e8&venue=cati&items=5&breeds=siyah,tekir,kizil,siyam,krem,beyaz,sfenks,cikolata,rusmavisi,duman,lila,altin,gece');
  await settled(page);
  await closeModals(page);
  await page.locator('#tabs [data-tab="album"]').tap();
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(800);
  await shot(page, info, '6-album');
});

test('7-zindan', async ({ page }, info) => {
  await page.goto('/?debug=1&purrs=5e6&venue=kafe&items=4&breeds=siyah,tekir,siyam,cikolata,altin');
  await settled(page);
  await closeModals(page);
  await page.locator('#tabs [data-tab="dungeon"]').tap();
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(800);
  await shot(page, info, '7-zindan');
});

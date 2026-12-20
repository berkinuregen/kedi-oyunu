// Mağaza ekran görüntüleri: npx playwright test -c tools/magaza
// 440×956 @3x = 1320×2868 (App Store 6.9" iPhone boyutu)
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  workers: 1,
  use: { baseURL: 'http://localhost:5181', hasTouch: true, isMobile: true, viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 },
  webServer: { command: 'npx vite --port 5181 --strictPort --bypass-lock', url: 'http://localhost:5181', reuseExistingServer: false, cwd: '../..' },
  projects: [
    { name: 'en', use: { locale: 'en-US' } },
    { name: 'tr', use: { locale: 'tr-TR' } },
  ],
});

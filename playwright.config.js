import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:5180', hasTouch: true, isMobile: true },
  webServer: { command: 'npx vite --port 5180 --strictPort --bypass-lock', url: 'http://localhost:5180', reuseExistingServer: false },
  projects: [
    { name: 'iphone-tr', use: { viewport: { width: 390, height: 844 }, locale: 'tr-TR', deviceScaleFactor: 3 } },
    { name: 'kucuk-en', use: { viewport: { width: 360, height: 640 }, locale: 'en-US', deviceScaleFactor: 2 } },
  ],
});

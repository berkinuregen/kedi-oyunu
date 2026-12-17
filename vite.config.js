import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // her derlemede değişir: sahne görselleri ?v= ile istenir, telefon eski görseli önbellekten göstermez
  define: {
    __ASSET_VER__: JSON.stringify(Date.now().toString(36)),
    __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('./package.json', 'utf8')).version),
  },
  test: { include: ['tests/**/*.test.js'] },
});

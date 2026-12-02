import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/integration-ui',
  use: { baseURL: 'http://127.0.0.1:4180/kancolle-fleet-library/', browserName: 'chromium' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: 'node scripts/local-preview.mjs', url: 'http://127.0.0.1:4180/kancolle-fleet-library/', reuseExistingServer: false, timeout: 60000 },
});

import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/cloud-ui',
  use: { baseURL: 'http://127.0.0.1:4179/kancolle-fleet-library/', browserName: 'chromium' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: { command: 'node scripts/cloud-preview.mjs', url: 'http://127.0.0.1:4179/kancolle-fleet-library/', reuseExistingServer: false, timeout: 60000 },
});

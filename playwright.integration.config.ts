import { defineConfig } from '@playwright/test';
import { browserProjects } from './tests/browser-projects';
export default defineConfig({
  testDir: './tests/integration-ui',
  use: { baseURL: 'http://127.0.0.1:4180/kancolle-fleet-library/', browserName: 'chromium' },
  projects: browserProjects,
  workers: 2,
  webServer: { command: 'node scripts/local-preview.mjs', url: 'http://127.0.0.1:4180/kancolle-fleet-library/', reuseExistingServer: false, timeout: 60000 },
});

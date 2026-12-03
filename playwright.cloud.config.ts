import { defineConfig } from '@playwright/test';
import { browserProjects } from './tests/browser-projects';
export default defineConfig({
  testDir: './tests/cloud-ui',
  use: { baseURL: 'http://127.0.0.1:4179/kancolle-fleet-library/', browserName: 'chromium' },
  projects: browserProjects,
  workers: 3,
  webServer: { command: 'node scripts/cloud-preview.mjs', url: 'http://127.0.0.1:4179/kancolle-fleet-library/', reuseExistingServer: false, timeout: 60000 },
});

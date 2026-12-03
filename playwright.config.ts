import { defineConfig } from '@playwright/test';
import { browserProjects } from './tests/browser-projects';
export default defineConfig({
  testDir: './tests/ui',
  use: { baseURL: 'http://127.0.0.1:4178/kancolle-fleet-library/', browserName: 'chromium' },
  projects: browserProjects,
  workers: 3,
  webServer: { command: 'npm run preview -- --port 4178 --strictPort', url: 'http://127.0.0.1:4178/kancolle-fleet-library/', reuseExistingServer: false },
});

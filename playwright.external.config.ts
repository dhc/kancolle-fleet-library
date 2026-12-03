import { defineConfig } from '@playwright/test';
// Opt-in: synthetic fixtures only; never run by the publication workflow.
export default defineConfig({ testDir: './tests/external', workers: 1, timeout: 45000, use: { browserName: 'chromium', locale: 'ja-JP', actionTimeout: 10000 } });

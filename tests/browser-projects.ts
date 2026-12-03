import type { Project } from '@playwright/test';
export const browserProjects: Project[] = (['chromium', 'firefox', 'webkit'] as const).flatMap(browserName => [
  { name: `${browserName}-desktop`, use: { browserName, viewport: { width: 1280, height: 900 } } },
  { name: `${browserName}-mobile`, use: { browserName, viewport: { width: 375, height: 812 }, ...(browserName === 'firefox' ? {} : { isMobile: true, hasTouch: true }) } },
]);

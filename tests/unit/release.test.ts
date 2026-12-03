import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
// @ts-expect-error Build-time JS is tested without shipping it in the browser.
import { validateReleaseConfig } from '../../scripts/release-config.mjs';
describe('publication preparation stays opt-in', () => {
  it('only permits workflow_dispatch from main with an explicit confirmation', () => {
    const workflow = parse(readFileSync('.github/workflows/pages.yml', 'utf8'));
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch']);
    for (const job of Object.values(workflow.jobs) as any[]) { expect(job.if).toContain("github.ref == 'refs/heads/main'"); expect(job.if).toContain("inputs.confirmation == 'DEPLOY_PAGES'"); }
    expect(workflow.jobs.deploy.environment.name).toBe('github-pages');
    for (const job of Object.values(workflow.jobs) as any[]) for (const step of job.steps) if (step.uses) expect(step.uses).toMatch(/^actions\/[a-z-]+@[a-f0-9]{40}$/);
    expect(workflow.jobs.build.steps.find((s: any) => s.uses?.startsWith('actions/configure-pages')).with.enablement).toBe(false);
    expect(workflow.jobs.build.steps.map((s: any) => s.run ?? '').join('\n')).not.toMatch(/supabase.*(?:push|reset|link)/);
  });
  it('requires public production configuration and rejects missing/local/admin keys', () => {
    const env = { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' };
    expect(validateReleaseConfig(env).siteUrl).toBe('https://dhc.github.io/kancolle-fleet-library/');
    expect(() => validateReleaseConfig({})).toThrow();
    expect(() => validateReleaseConfig({ ...env, VITE_SUPABASE_URL: 'http://localhost:54321' })).toThrow();
    expect(() => validateReleaseConfig({ ...env, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_placeholder' })).toThrow();
  });
});

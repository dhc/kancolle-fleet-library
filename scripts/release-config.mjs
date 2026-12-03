import { pathToFileURL } from 'node:url';
export const SITE_URL = 'https://dhc.github.io/kancolle-fleet-library/';
export function validateReleaseConfig(env) {
  const value = env.VITE_SUPABASE_URL; const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!value || !key) throw new Error('Both public Supabase Actions variables must be configured.');
  let url; try { url = new URL(value); } catch { throw new Error('Invalid public Supabase URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('Release requires a public HTTPS Supabase origin.');
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    let role = ''; try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role; } catch { /* reject below */ }
    if (key.split('.').length !== 3 || role !== 'anon') throw new Error('Release requires a publishable or anon key; administrative keys are forbidden.');
  }
  return { siteUrl: SITE_URL, base: new URL(SITE_URL).pathname };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { validateReleaseConfig(process.env); console.log('Public release configuration OK'); } catch (e) { console.error(e.message); process.exitCode = 1; }
}

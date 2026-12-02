import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
const env = { ...process.env, VITE_SUPABASE_URL: 'http://127.0.0.1:54329', VITE_SUPABASE_PUBLISHABLE_KEY: 'cloud-test-public-key' };
const build = spawnSync(process.execPath, [vite, 'build', '--outDir', 'dist-cloud'], { env, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);
const child = spawn(process.execPath, [vite, 'preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort', '--outDir', 'dist-cloud'], { env, stdio: 'inherit' });
process.on('SIGTERM', () => child.kill()); process.on('SIGINT', () => child.kill()); child.on('exit', code => process.exit(code ?? 0));

import { execFileSync } from 'node:child_process';
const git = args => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const paths = git(['ls-files', '-z']).split('\0').filter(Boolean);
const forbidden = /(^|\/)(\.env(?:\..+)?|id_rsa|id_ed25519)$|\.(?:pem|p12|pfx|key)$|^(?:test-results|playwright-report|tests\/fixtures\/private|dist(?:-.*)?|node_modules)\//;
for (const path of paths) if (path !== '.env.example' && forbidden.test(path)) throw new Error(`Private/generated file tracked: ${path}`);
const blobs = git(['rev-list', '--objects', '--all']).trim().split('\n').map(line => line.split(' ')[0]);
const candidates = new Set([...blobs, ...git(['ls-files', '-s']).split('\n').filter(Boolean).map(line => line.split(/\s+/)[1])]);
const patterns = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{16,}/],
  ['AWS access key', /(?:AKIA|ASIA)[A-Z0-9]{16}/],
];
let checked = 0;
for (const sha of candidates) {
  if (git(['cat-file', '-t', sha]).trim() !== 'blob') continue;
  const body = git(['cat-file', 'blob', sha]); checked++;
  for (const [name, regex] of patterns) if (regex.test(body)) throw new Error(`Potential ${name} in Git blob ${sha}; value withheld.`);
  for (const token of body.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) ?? []) {
    try { if (JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).role === 'service_role') throw new Error(`Administrative JWT in Git blob ${sha}; value withheld.`); } catch (e) { if (e.message.startsWith('Administrative JWT')) throw e; }
  }
}
console.log(`Tracked paths and ${checked} historical/staged text blobs passed credential-pattern review. Manual personal-data review is still required.`);

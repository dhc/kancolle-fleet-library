import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { questPeriod, expeditionClass } from './classification.mjs';

const root = new URL('../', import.meta.url);
const json = (x) => JSON.stringify(x, null, 2) + '\n';
const hash = (x) => createHash('sha256').update(x).digest('hex');
function assert(ok, message) { if (!ok) throw new Error(message); }
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  assert(response.ok, `${response.status}: ${url}`);
  return Buffer.from(await response.arrayBuffer());
}
export function extractMaster(raw, questSources) {
  const a = raw.api_data ?? raw;
  function table(key, convert) {
    assert(Array.isArray(a[key]) && a[key].length, `missing ${key}`);
    const rows = a[key].map(convert).sort((a, b) => a.id - b.id);
    assert(rows.every(x => Number.isSafeInteger(x.id) && x.id > 0 && typeof x.name === 'string' && x.name.trim()), `invalid ${key}`);
    assert(new Set(rows.map(x => x.id)).size === rows.length, `duplicate ${key}`);
    return rows;
  }
  const ships = table('api_mst_ship', x => ({ id: x.api_id, name: x.api_name, typeId: x.api_stype, slots: x.api_slot_num }));
  assert(ships.every(x => Number.isInteger(x.slots) && x.slots >= 0), 'invalid slot count');
  const equipment = table('api_mst_slotitem', x => ({ id: x.api_id, name: x.api_name }));
  const shipTypes = table('api_mst_stype', x => ({ id: x.api_id, name: x.api_name }));
  const areas = table('api_mst_maparea', x => ({ id: x.api_id, name: x.api_name }));
  const maps = table('api_mst_mapinfo', x => ({ id: x.api_id, name: x.api_name, areaId: x.api_maparea_id, number: x.api_no }));
  const expeditions = table('api_mst_mission', x => ({ id: x.api_id, name: x.api_name, displayId: x.api_disp_no, areaId: x.api_maparea_id, damageType: x.api_damage_type, resetType: x.api_reset_type, ...expeditionClass(x) }));
  assert(expeditions.every(x => typeof x.displayId === 'string' && Number.isInteger(x.damageType) && Number.isInteger(x.resetType)), 'invalid mission fields');
  const [primary, fallback] = questSources;
  assert(Object.keys(primary).length > 100 && Object.keys(fallback).length > 100, 'quest source incomplete');
  const quests = [...new Set([...Object.keys(primary), ...Object.keys(fallback)])].filter(id => id !== 'eof').map(id => {
    const q = primary[id] ?? fallback[id];
    assert(/^\d+$/.test(id) && typeof q.name === 'string' && typeof q.code === 'string', 'invalid quest');
    // Codes are community identifiers. Do not infer single/annual/seasonal from absence of a prefix.
    const period = questPeriod(primary[id], fallback[id]);
    return { id, code: q.code, name: q.name, period, source: primary[id] ? 'kcanotify' : 'kc3' };
  }).sort((a, b) => Number(a.id) - Number(b.id));
  return { schema: 1, ships, equipment, shipTypes, areas, maps, expeditions, quests };
}
export async function main() {
  const lockUrl = new URL('data/master-sources.json', root);
  if (process.argv.includes('--refresh-sources')) {
    const sources = [];
    for (const repo of ['antest1/kcanotify-gamedata', 'KC3Kai/kc3-translations']) {
      const info = JSON.parse(await get(`https://api.github.com/repos/${repo}/commits/master`));
      assert(/^[a-f0-9]{40}$/.test(info.sha), 'invalid commit');
      sources.push({ repo, commit: info.sha, license: 'MIT', paths: repo.startsWith('antest1') ? ['api_start2', 'files/quests-jp.json', 'LICENSE'] : ['data/jp/quests.json', 'LICENSE'] });
    }
    await mkdir(new URL('data/', root), { recursive: true });
    await writeFile(lockUrl, json({ schema: 1, sources }));
  }
  const lock = JSON.parse(await readFile(lockUrl, 'utf8'));
  if (process.argv.includes('--check')) {
    const bytes = await readFile(new URL('src/data/master.json', root));
    const master = JSON.parse(bytes);
    const manifest = JSON.parse(await readFile(new URL('data/master-manifest.json', root), 'utf8'));
    assert(hash(bytes) === manifest.sha256, 'generated master checksum mismatch');
    assert(JSON.stringify(manifest.sources) === JSON.stringify(lock.sources), 'source lock mismatch');
    for (const key of ['ships', 'equipment', 'shipTypes', 'areas', 'maps', 'expeditions', 'quests']) {
      assert(master[key].length === manifest.counts[key] && master[key].length > 0, `count mismatch: ${key}`);
      assert(new Set(master[key].map(x => x.id)).size === master[key].length, `duplicate: ${key}`);
    }
    for (const source of lock.sources) {
      const bytes = await readFile(new URL(`public/licenses/${source.repo.split('/')[0]}.txt`, root));
      assert(hash(bytes) === manifest.licenses[source.repo], 'license checksum mismatch');
    }
    console.log('Master checksums, licenses, source lock and counts OK');
    return;
  }
  const files = new Map();
  const sourceFiles = [];
  for (const source of lock.sources) {
    assert(/^[a-f0-9]{40}$/.test(source.commit), 'unpinned source');
    for (const path of source.paths) {
      const url = `https://raw.githubusercontent.com/${source.repo}/${source.commit}/${path}`;
      const bytes = await get(url);
      files.set(`${source.repo}/${path}`, bytes);
      sourceFiles.push({ url, sha256: hash(bytes) });
    }
  }
  const primary = lock.sources[0].repo;
  const secondary = lock.sources[1].repo;
  const raw = files.get(`${primary}/api_start2`);
  const master = extractMaster(JSON.parse(gunzipSync(raw)), [JSON.parse(files.get(`${primary}/files/quests-jp.json`)), JSON.parse(files.get(`${secondary}/data/jp/quests.json`))]);
  const content = json(master);
  const licenses = {};
  await mkdir(new URL('public/licenses/', root), { recursive: true });
  await mkdir(new URL('src/data/', root), { recursive: true });
  for (const source of lock.sources) {
    const bytes = files.get(`${source.repo}/LICENSE`);
    licenses[source.repo] = hash(bytes);
    await writeFile(new URL(`public/licenses/${source.repo.split('/')[0]}.txt`, root), bytes);
  }
  await writeFile(new URL('src/data/master.json', root), content);
  await writeFile(new URL('data/master-manifest.json', root), json({ schema: 1, sources: lock.sources, sourceFiles, licenses, sha256: hash(content), counts: Object.fromEntries(Object.entries(master).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])) }));
  console.log('Generated master', master.ships.length, 'ships,', master.quests.length, 'quests');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => { console.error(error); process.exitCode = 1; });

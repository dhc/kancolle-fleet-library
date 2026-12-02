import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const url = process.env.LOCAL_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const key = process.env.LOCAL_SUPABASE_ANON_KEY;
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Local API tests refuse non-loopback targets.');
if (!key || key.startsWith('sb_secret_')) throw new Error('Set LOCAL_SUPABASE_ANON_KEY to the local public anon/publishable key.');
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = client(); const a = client(); const b = client(); const id = randomUUID();
const seed = { id, name: 'Synthetic API test', deck: { version: 4, f1: { s1: { id: '327', items: {} } } }, memo: '', referenceUrls: [], labels: [{ kind: 'map', key: '11', name: '1-1' }] };
async function rpc(c, r, rev = null) { return c.rpc('fleet_write_batch', { p_writes: [{ record: r, expectedRevision: rev }] }); }
async function signup(c) {
  const { data, error } = await c.auth.signUp({ email: `fleet-test-${randomUUID()}@example.test`, password: `${randomUUID()}aA1!` });
  assert(!error && data.session, 'Local test signup requires auth.email.enable_confirmations=false');
  return data.user.id;
}
function denied(r) { assert(r.error, 'Expected permission or revision rejection'); }
try {
  const userA = await signup(a); const userB = await signup(b);
  for (const table of ['fleets', 'fleet_labels']) {
    denied(await anon.from(table).select('*')); denied(await anon.from(table).insert({}));
    denied(await anon.from(table).update({ user_id: userA }).eq(table === 'fleets' ? 'id' : 'fleet_id', id));
    denied(await anon.from(table).delete().eq(table === 'fleets' ? 'id' : 'fleet_id', id));
  }
  denied(await rpc(anon, seed));
  const saved = await rpc(a, { ...seed, user_id: userB, revision: 99 }); assert(!saved.error && saved.data[0].user_id === userA && saved.data[0].revision === 1);
  for (const table of ['fleets', 'fleet_labels']) {
    const rows = await b.from(table).select('*'); assert(!rows.error && rows.data.length === 0);
    denied(await b.from(table).insert(table === 'fleets' ? { ...seed, user_id: userA } : { user_id: userA, fleet_id: id, kind: 'map', label_key: 'x', name: 'x' }));
    denied(await b.from(table).update({ user_id: userB }).eq(table === 'fleets' ? 'id' : 'fleet_id', id));
    denied(await b.from(table).delete().eq(table === 'fleets' ? 'id' : 'fleet_id', id));
  }
  denied(await rpc(b, seed, 1)); denied(await b.rpc('fleet_delete', { p_id: id, p_revision: 1 }));
  assert(!(await rpc(a, { ...seed, name: 'Updated' }, 1)).error);
  const stale = await rpc(a, seed, 1); assert(stale.error?.code === '40001');
  const batch = await a.rpc('fleet_write_batch', { p_writes: [{ record: { ...seed, id: randomUUID() }, expectedRevision: null }, { record: { ...seed, id: randomUUID(), labels: [{ kind: 'invalid', key: 'x', name: 'x' }] }, expectedRevision: null }] }); denied(batch);
  const remaining = await a.from('fleets').select('*'); assert(!remaining.error && remaining.data.length === 1 && remaining.data[0].name === 'Updated');
  const labels = await a.from('fleet_labels').select('*'); assert(!labels.error && labels.data.length === 1);
  assert(!(await a.rpc('fleet_delete', { p_id: id, p_revision: 2 })).error);
  assert((await a.from('fleet_labels').select('*')).data.length === 0);
  console.log('Local Supabase HTTP API: anonymous + two-user privileges/RLS, atomic rollback, conflict, cascade OK');
} catch (error) {
  console.error('Local API verification FAILED:', error instanceof Error ? error.message : 'unexpected result'); process.exitCode = 1;
} finally { await a.auth.signOut(); await b.auth.signOut(); }

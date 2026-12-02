import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createBackup, parseBackup, restorePlan } from '../../src/backup';
import { CloudAuth, SupabaseFleetRepository } from '../../src/cloud';
import { newRecord, updatedRecord, type FleetRecord } from '../../src/library';
const url = process.env.LOCAL_SUPABASE_URL ?? '';
const key = process.env.LOCAL_SUPABASE_ANON_KEY ?? '';
if (!key || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Integration tests require a loopback Supabase and its public key.');
const credentials = () => ({ email: `integration-${crypto.randomUUID()}@example.test`, password: `${crypto.randomUUID()}aA1!` });
const credsA = credentials(); const credsB = credentials();
let failNextWrite = false;
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
  if (failNextWrite && String(input).endsWith('/rpc/fleet_write_batch')) { failNextWrite = false; return Promise.reject(new TypeError('synthetic network loss')); }
  return fetch(input, init);
} } });
const a = client(); const b = client();
let authA: CloudAuth; let authB: CloudAuth; let switchedAuth: CloudAuth | undefined;
let repoA: SupabaseFleetRepository; let repoB: SupabaseFleetRepository; let userA: string; let userB: string;
let current: FleetRecord; let backup: string;
async function signup(c: SupabaseClient, creds: ReturnType<typeof credentials>) {
  const { data, error } = await c.auth.signUp(creds);
  if (error || !data.session) throw new Error(`Local signup failed: ${error?.code ?? 'no session'}`);
  return data.user!.id;
}
beforeAll(async () => {
  userA = await signup(a, credsA); userB = await signup(b, credsB);
  authA = new CloudAuth(a); authB = new CloudAuth(b);
  await vi.waitFor(() => { expect(authA.snapshot().session?.user.id).toBe(userA); expect(authB.snapshot().session?.user.id).toBe(userB); });
  repoA = new SupabaseFleetRepository(a, userA, authA.fence); repoB = new SupabaseFleetRepository(b, userB, authB.fence);
});
afterAll(async () => {
  authA?.dispose(); authB?.dispose(); switchedAuth?.dispose();
  // Remove only records belonging to these new synthetic users. Auth users remain in the local test stack.
  for (const [c, creds] of [[a, credsA], [b, credsB]] as const) {
    const { error } = await c.auth.signInWithPassword(creds);
    if (!error) {
      const { data } = await c.rpc('fleet_read_snapshot');
      if (Array.isArray(data)) for (const r of data) await c.rpc('fleet_delete', { p_id: r.id, p_revision: r.revision });
    }
    await c.auth.signOut();
  }
});
describe.sequential('real local GoTrue + PostgREST + PostgreSQL + production adapter', () => {
  it('saves, reads, edits and backs up without leaking the record to the other user', async () => {
    const raw = { version: 4, f3: { s7: { id: '327', lv: 80, items: { i4: { id: 131, rf: '4', extension: true } } } }, a1: { opaque: true } };
    const record = newRecord({ name: '実API結合試験', deck: raw, memo: '合成データ', referenceUrls: ['https://example.com'], labels: [{ kind: 'map', key: '11', name: '1-1' }, { kind: 'quest', key: '214', name: 'あ号' }] });
    [current] = await repoA.putMany([{ record, expectedRevision: null }]);
    expect(current.deck).toEqual(raw); expect(current.revision).toBe(1); expect(await repoB.list()).toEqual([]);
    const next = updatedRecord(current, { ...current, memo: '更新済み' });
    [current] = await repoA.putMany([{ record: next, expectedRevision: 1 }]);
    expect(current.revision).toBe(2); expect((await repoA.list())[0].labels).toHaveLength(2);
    backup = createBackup(await repoA.list()); expect(backup).not.toContain('user_id'); expect(parseBackup(backup)[0].deck).toEqual(raw);
  });
  it('protects existing data from stale restore and transport failures and atomically rolls back replacement', async () => {
    const preview = restorePlan(parseBackup(backup), await repoA.list(), 'replace');
    [current] = await repoA.putMany([{ record: updatedRecord(current, { ...current, name: '競合後の正本' }), expectedRevision: current.revision }]);
    await expect(repoA.putMany(preview)).rejects.toThrow('更新済み');
    failNextWrite = true;
    await expect(repoA.putMany([{ record: updatedRecord(current, { ...current, memo: '保存されない' }), expectedRevision: current.revision }])).rejects.toThrow('通信・保存');
    expect((await repoA.list())[0]).toEqual(current);
    const bad = newRecord({ ...current, name: 'bad' });
    const { error } = await a.rpc('fleet_write_batch', { p_writes: [
      { record: { ...current, name: 'must roll back' }, expectedRevision: current.revision },
      { record: { ...bad, labels: [{ kind: 'invalid', key: 'x', name: 'x' }] }, expectedRevision: null },
    ] });
    expect(error?.code).toBe('23514'); expect(await repoA.list()).toEqual([current]);
  });
  it('restores the same backup into the current second user with skip/copy/replace protection', async () => {
    const imported = await repoB.putMany(restorePlan(parseBackup(backup), await repoB.list(), 'skip'));
    expect(imported[0].id).toBe(current.id); expect(imported[0].revision).toBe(1);
    expect(restorePlan(parseBackup(backup), await repoB.list(), 'skip')).toEqual([]);
    const copies = await repoB.putMany(restorePlan(parseBackup(backup), await repoB.list(), 'copy'));
    expect(copies[0].id).not.toBe(current.id); expect(await repoA.list()).toEqual([current]);
    const own = await b.from('fleets').select('user_id'); expect(own.data?.every(r => r.user_id === userB)).toBe(true);
  });
  it('refreshes a real session, clears on logout, then switches the same SDK client to user B', async () => {
    const generation = authA.snapshot().generation;
    const refreshed = await a.auth.refreshSession(); expect(refreshed.error).toBeNull(); expect(refreshed.data.session?.user.id).toBe(userA);
    expect(authA.snapshot().generation).toBe(generation); expect(await repoA.list()).toEqual([current]);
    await authA.logout(); expect(authA.snapshot().session).toBeNull(); expect((await a.auth.getSession()).data.session).toBeNull();
    await expect(repoA.list()).rejects.toThrow('アカウントが変更'); authA.dispose();
    const login = await a.auth.signInWithPassword(credsB); expect(login.error).toBeNull();
    switchedAuth = new CloudAuth(a); await vi.waitFor(() => expect(switchedAuth!.snapshot().session?.user.id).toBe(userB));
    const switchedRepo = new SupabaseFleetRepository(a, userB, switchedAuth.fence);
    const rows = await switchedRepo.list(); expect(rows).toHaveLength(2); expect(rows.some(r => r.name === '競合後の正本')).toBe(false);
  });
});

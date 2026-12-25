import { describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { CloudAuth, SessionFence, SupabaseFleetRepository, cloudError, oauthRedirect } from '../../src/cloud';
import { createBackup, parseBackup, restorePlan } from '../../src/backup';
import { isMemoDeck, memoDeck, newRecord } from '../../src/library';
const A = '11111111-1111-4111-8111-111111111111'; const B = '22222222-2222-4222-8222-222222222222';
const input = () => newRecord({ name: 'バックアップ', deck: { version: 4, f3: { s7: { id: '327', items: { i4: { id: 131, rf: '4', extra: true } }, future: {} } }, a1: { opaque: true } }, memo: '', referenceUrls: [], labels: [] });
const session = (id: string) => ({ access_token: 'test', refresh_token: 'test', expires_at: 9999999999, user: { id } });
describe('backups and explicit migration planning', () => {
  it('round-trips memo-only records through backup and restore without treating ordinary empty fleets as memos', () => {
    const memo = newRecord({ name: '記事メモ', memo: 'https://example.com/article', labels: [], referenceUrls: [], deck: memoDeck() });
    const restored = parseBackup(createBackup([memo]));
    expect(restored).toEqual([memo]);
    expect(isMemoDeck(restored[0].deck)).toBe(true);
    expect(isMemoDeck({ version: 4, f1: {} })).toBe(false);
    expect(isMemoDeck({ ...memoDeck(), f2: { s1: { id: 1 } } })).toBe(false);
    expect(restorePlan(restored, [], 'copy')[0].record.memo).toBe(memo.memo);
  });
  it('round-trips whole records and excludes untrusted owner fields', () => {
    const r = { ...input(), user_id: B };
    const text = createBackup([r]); expect(text).not.toContain('user_id');
    expect(parseBackup(text)).toEqual([inputRecord(r)]);
    const payload = JSON.parse(text); payload.records[0].user_id = B;
    expect(parseBackup(JSON.stringify(payload))[0]).not.toHaveProperty('user_id');
  });
  it('skips duplicates by default, preserves non-target records, and uses current revisions for explicit replacement', () => {
    const old = input(); const incoming = { ...old, name: '復元', revision: 999 };
    expect(restorePlan([incoming], [old], 'skip')).toEqual([]);
    const replace = restorePlan([incoming], [old], 'replace')[0];
    expect(replace.expectedRevision).toBe(1); expect(replace.record.revision).toBe(2);
    const copy = restorePlan([incoming], [old], 'copy')[0]; expect(copy.record.id).not.toBe(old.id); expect(copy.expectedRevision).toBeNull();
    expect(restorePlan([incoming], [], 'skip')[0].record.revision).toBe(1);
  });
  it('rejects whole malformed backups rather than partially restoring', () => {
    const text = createBackup([input()]); const b = JSON.parse(text); b.records.push({ ...b.records[0], deck: { version: 3 } });
    expect(() => parseBackup(JSON.stringify(b))).toThrow();
    expect(() => parseBackup(createBackup([input(), { ...input(), referenceUrls: ['javascript:alert(1)'] }]))).toThrow();
    const dup = input(); expect(() => parseBackup(createBackup([dup, dup]))).toThrow('重複');
  });
});
function inputRecord(r: ReturnType<typeof input>) { const { id, name, deck, memo, referenceUrls, labels, createdAt, updatedAt, revision } = r; return { id, name, deck, memo, referenceUrls, labels, createdAt, updatedAt, revision }; }
describe('cloud adapter and session fencing', () => {
  function setup(fetcher: typeof fetch) {
    const client = createClient('http://127.0.0.1:54329', 'test-key', { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: fetcher } });
    vi.spyOn(client.auth, 'getSession').mockResolvedValue({ data: { session: session(A) as any }, error: null });
    const fence = new SessionFence(); fence.set(A);
    return { client, fence, repo: new SupabaseFleetRepository(client, A, fence) };
  }
  it('uses the real SDK transport; strips ownership and server-managed fields from writes', async () => {
    let body: any; let authorization = '';
    const r = input(); const response = { id: r.id, user_id: A, name: r.name, deck: r.deck, memo: '', reference_urls: [], fleet_labels: [], revision: 1, created_at: r.createdAt, updated_at: r.updatedAt };
    const { repo } = setup(async (_url, init) => { body = JSON.parse(init!.body as string); authorization = new Headers(init!.headers).get('Authorization') ?? ''; return new Response(JSON.stringify([response]), { headers: { 'Content-Type': 'application/json' } }); });
    expect(await repo.putMany([{ record: { ...r, user_id: B } as any, expectedRevision: null }])).toEqual([r]);
    expect(body.p_writes[0].record).not.toHaveProperty('user_id'); expect(body.p_writes[0].record).not.toHaveProperty('revision');
    expect(authorization).toBe('Bearer test');
  });
  it('rejects delayed results after a user switch and never reuses a revoked lease', async () => {
    let release!: (r: Response) => void;
    const { repo, fence } = setup(() => new Promise(resolve => { release = resolve; }));
    const pending = repo.list(); await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    fence.set(B); release(new Response('[]', { headers: { 'Content-Type': 'application/json' } }));
    await expect(pending).rejects.toThrow('アカウントが変更');
    fence.set(A); await expect(repo.list()).rejects.toThrow('アカウントが変更');
  });
  it('pins the request token even if the SDK token lookup observes another account', async () => {
    let authorization = '';
    const { repo, client } = setup(async (_url, init) => { authorization = new Headers(init?.headers).get('Authorization') ?? ''; return new Response('[]', { headers: { 'Content-Type': 'application/json' } }); });
    vi.mocked(client.auth.getSession).mockResolvedValueOnce({ data: { session: { ...session(A), access_token: 'token-of-A' } as any }, error: null }).mockResolvedValue({ data: { session: { ...session(B), access_token: 'token-of-B' } as any }, error: null });
    await repo.list(); expect(authorization).toBe('Bearer token-of-A');
  });
  it('rejects expired sessions before writing; maps conflicts and communication failures without echoing details', async () => {
    const fetcher = vi.fn(); const { repo, client } = setup(fetcher);
    vi.mocked(client.auth.getSession).mockResolvedValue({ data: { session: null }, error: null });
    await expect(repo.putMany([{ record: input(), expectedRevision: null }])).rejects.toThrow('認証'); expect(fetcher).not.toHaveBeenCalled();
    expect(cloudError({ code: '40001' }).message).toContain('更新済み'); expect(cloudError({ code: 'secret-from-server' }).message).not.toContain('secret-from-server');
  });
  it('builds the redirect from the actual origin and configured base path', () => {
    expect(oauthRedirect('http://127.0.0.1:5173', '/kancolle-fleet-library/')).toBe('http://127.0.0.1:5173/kancolle-fleet-library/');
    expect(oauthRedirect('https://dhc.github.io', '/kancolle-fleet-library/')).toBe('https://dhc.github.io/kancolle-fleet-library/');
  });
  it('clears auth synchronously on logout before network completion', async () => {
    let handler: any; let finish!: (r: any) => void;
    const client = { auth: { onAuthStateChange: (cb: any) => { handler = cb; return { data: { subscription: { unsubscribe: vi.fn() } } }; }, getSession: async () => ({ data: { session: session(A) }, error: null }), signOut: () => new Promise(resolve => { finish = resolve; }) } } as any;
    const auth = new CloudAuth(client); await vi.waitFor(() => expect(auth.snapshot().session?.user.id).toBe(A));
    const lease = auth.fence.lease(A); const logout = auth.logout();
    expect(auth.snapshot().session).toBeNull(); expect(() => lease()).toThrow();
    handler('TOKEN_REFRESHED', session(A)); expect(auth.snapshot().session).toBeNull();
    finish({ error: null }); await logout; auth.dispose();
  });
});

import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { validateRecord, type FleetRecord, type FleetRepository, type Write } from './library';
export function oauthRedirect(origin: string, base: string) { return new URL(base, origin).href; }
export class SessionFence {
  private user: string | null = null; private epoch = 0;
  set(user: string | null) { if (this.user !== user) { this.user = user; this.epoch++; } }
  invalidate() { this.user = null; this.epoch++; }
  lease(user: string) {
    const epoch = this.epoch;
    return () => { if (this.user !== user || epoch !== this.epoch) throw new Error('アカウントが変更されました。現在のアカウントで再読み込みしてください。'); };
  }
}
type AuthState = { ready: boolean; session: Session | null; generation: number; error: string };
export class CloudAuth {
  readonly fence = new SessionFence();
  private state: AuthState = { ready: false, session: null, generation: 0, error: '' };
  private listeners = new Set<() => void>();
  private sequence = 0;
  private loggedOut = false;
  private subscription: { unsubscribe(): void };
  private storageListener?: (event: StorageEvent) => void;
  constructor(readonly client: SupabaseClient, private storageKey?: string) {
    if (storageKey && typeof window !== 'undefined') {
      this.storageListener = event => { if (event.key === storageKey && event.newValue === null) { this.loggedOut = true; this.sequence++; this.update(null); } };
      window.addEventListener('storage', this.storageListener);
    }
    this.subscription = client.auth.onAuthStateChange((_event, session) => { this.sequence++; if (!this.loggedOut || !session) this.update(session); }).data.subscription;
    const sequence = this.sequence;
    void client.auth.getSession().then(({ data, error }) => { if (sequence === this.sequence) this.update(data.session, error ? '認証状態を取得できません。再試行してください。' : ''); }).catch(() => { if (sequence === this.sequence) this.update(null, '認証状態を取得できません。'); });
  }
  private update(session: Session | null, error = '') {
    const changed = this.state.session?.user.id !== session?.user.id;
    if (changed) { this.fence.invalidate(); this.fence.set(session?.user.id ?? null); }
    this.state = { ready: true, session, error, generation: this.state.generation + (changed ? 1 : 0) };
    this.listeners.forEach(l => l());
  }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  async login() {
    this.loggedOut = false;
    const { error } = await this.client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: oauthRedirect(location.origin, import.meta.env.BASE_URL), queryParams: { prompt: 'select_account' } } });
    if (error) throw new Error('Googleログインを開始できません。接続と認証設定を確認してください。');
  }
  async logout() {
    // Clear visible data and invalidate outstanding requests before contacting the server.
    this.loggedOut = true; this.sequence++; this.fence.invalidate(); this.update(null);
    let error: unknown;
    try { ({ error } = await this.client.auth.signOut({ scope: 'local' })); }
    catch (e) { error = e; }
    finally { if (this.storageKey) { try { localStorage.removeItem(this.storageKey); localStorage.removeItem(`${this.storageKey}-code-verifier`); } catch { error ??= new Error('storage'); } } }
    if (error) throw new Error('画面のデータは消去しましたが、ログアウト通信に失敗しました。再試行してください。');
  }
  dispose() { this.subscription.unsubscribe(); this.fence.invalidate(); this.listeners.clear(); if (this.storageListener) window.removeEventListener('storage', this.storageListener); }
}
export function createCloud(url?: string, key?: string): CloudAuth | null {
  if (!url || !key) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) throw new Error('Supabase接続先はHTTPSまたはローカル検証環境を指定してください。');
  if (key.startsWith('sb_secret_')) throw new Error('ブラウザには公開可能なキーのみ設定してください。');
  if (key.split('.').length === 3) {
    let role = ''; try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { /* invalid key */ }
    if (role === 'service_role') throw new Error('ブラウザには管理者キーを設定できません。');
  }
  if (!key.startsWith('sb_publishable_') && !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
    let role = ''; try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { /* invalid key */ }
    if (role !== 'anon') throw new Error('Supabaseのpublishable keyまたはanon keyを指定してください。');
  }
  const storageKey = `fleet-library.auth.${parsed.host}`;
  const client = createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey } });
  return new CloudAuth(client, storageKey);
}
class CloudRepositoryError extends Error {}
export function cloudError(error: { code?: string; status?: number } | null | undefined): Error {
  if (error?.code === '40001' || error?.code === '23505') return new CloudRepositoryError('別の画面で更新済み、またはIDが重複しています。入力を控えてから一覧を再読み込みしてください。');
  if (error?.status === 401 || error?.code === 'PGRST301' || error?.code === '42501') return new CloudRepositoryError('認証の有効期限またはアクセス権を確認できません。入力を控えてから再ログインしてください。');
  return new CloudRepositoryError('クラウド通信・保存に失敗しました。入力は残しています。接続やDB適用状況を確認して再試行してください。');
}
export function fromCloud(row: any): FleetRecord {
  return validateRecord({ id: row.id, name: row.name, deck: row.deck, memo: row.memo, referenceUrls: row.reference_urls,
    labels: (row.fleet_labels ?? []).map((l: any) => ({ kind: l.kind, key: l.label_key, name: l.name })), createdAt: row.created_at, updatedAt: row.updated_at, revision: Number(row.revision) });
}
export class SupabaseFleetRepository implements FleetRepository {
  private assertCurrent: () => void;
  constructor(private client: SupabaseClient, private userId: string, fence: SessionFence) { this.assertCurrent = fence.lease(userId); }
  private async guarded<T>(run: (token: string) => Promise<T>) {
    this.assertCurrent(); const { data, error } = await this.client.auth.getSession(); this.assertCurrent();
    if (error || !data.session || data.session.user.id !== this.userId) throw cloudError({ status: 401 });
    try { const value = await run(data.session.access_token); this.assertCurrent(); return value; } catch (e) { this.assertCurrent(); if (e instanceof CloudRepositoryError) throw e; throw cloudError(e as any); }
  }
  async list(): Promise<FleetRecord[]> {
    return this.guarded(async token => {
      const { data, error } = await this.client.rpc('fleet_read_snapshot').setHeader('Authorization', `Bearer ${token}`);
      if (error) throw cloudError(error);
      if (!Array.isArray(data) || data.some(row => row.user_id !== this.userId)) throw new CloudRepositoryError('クラウドの取得結果を確認できません。');
      return data.map(fromCloud);
    });
  }
  async putMany(writes: Write[]): Promise<FleetRecord[]> {
    writes.forEach(w => validateRecord(w.record));
    return this.guarded(async token => {
      const payload = writes.map(({ record: r, expectedRevision }) => ({ expectedRevision, record: { id: r.id, name: r.name, deck: r.deck, memo: r.memo, referenceUrls: r.referenceUrls, labels: r.labels } }));
      const { data, error } = await this.client.rpc('fleet_write_batch', { p_writes: payload }).setHeader('Authorization', `Bearer ${token}`);
      if (error) throw cloudError(error);
      if (!Array.isArray(data) || data.length !== writes.length) throw new CloudRepositoryError('保存結果を確認できません。再送せず一覧を再読み込みしてください。');
      return data.map(fromCloud);
    });
  }
  async remove(id: string, revision: number): Promise<void> {
    await this.guarded(async token => { const { error } = await this.client.rpc('fleet_delete', { p_id: id, p_revision: revision }).setHeader('Authorization', `Bearer ${token}`); if (error) throw cloudError(error); });
  }
}

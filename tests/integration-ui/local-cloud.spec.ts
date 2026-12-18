import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { newRecord } from '../../src/library';
import { sharePost } from '../share-post';

// Keep Playwright request routing independent of service worker pass-through.
test.use({ serviceWorkers: 'block' });

const api = process.env.LOCAL_SUPABASE_URL ?? '';
const key = process.env.LOCAL_SUPABASE_ANON_KEY ?? '';
if (!key || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(api).hostname)) throw new Error('Real UI integration requires a loopback API and public key.');
const storageKey = `fleet-library.auth.${new URL(api).host}`;
test('real local auth refresh, migration, edit conflict, restore, logout and user separation', async ({ page }, info) => {
  test.setTimeout(60000);
  const a = createClient(api, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const b = createClient(api, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const signup = async (client: typeof a) => {
    const result = await client.auth.signUp({ email: `browser-${crypto.randomUUID()}@example.test`, password: `${crypto.randomUUID()}aA1!` });
    if (result.error || !result.data.session) throw new Error(`Local signup failed: ${result.error?.code ?? 'no session'}`);
    return result.data.session;
  };
  const sessionA = await signup(a); const sessionB = await signup(b);
  const source = newRecord({ name: '端末の合成編成', deck: { version: 4, hqlv: 120, f3: { s3: { id: '327', lv: 80, luck: 12, items: { i1: { id: 75 }, i4: { id: 131, rf: '4', future: true } }, opaque: { keep: true } } }, a1: { future: ['retain'] } }, memo: '移行前メモ', referenceUrls: ['https://example.com'], labels: [{ kind: 'map', key: '11', name: '1-1' }, { kind: 'quest', key: '214', name: 'あ号' }] });
  const errors: string[] = []; let refreshRequests = 0;
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url().includes('/auth/v1/token?grant_type=refresh_token')) refreshRequests++; });
  await page.addInitScript(({ key, value }) => {
    if (!sessionStorage.getItem('seeded-local-session')) { localStorage.setItem(key, JSON.stringify(value)); sessionStorage.setItem('seeded-local-session', '1'); }
  }, { key: storageKey, value: { ...sessionA, expires_at: Math.floor(Date.now() / 1000) - 10 } });
  try {
    await page.goto('./'); await expect(page.getByText(`ログイン中: ${sessionA.user.email}`, { exact: true })).toBeVisible(); expect(refreshRequests).toBeGreaterThan(0);
    await page.evaluate(async json => { const record = JSON.parse(json); await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('kancolle-fleet-library-local-v1', 1); req.onupgradeneeded = () => req.result.createObjectStore('fleets', { keyPath: 'id' }); req.onerror = () => reject(req.error);
      req.onsuccess = () => { const db = req.result; const tx = db.transaction('fleets', 'readwrite'); tx.objectStore('fleets').put(record); tx.oncomplete = () => { db.close(); resolve(); }; };
    }); }, JSON.stringify(source));
    await expect(page.locator('.record-card')).toHaveCount(0);
    await page.getByText('管理・設定').click();await page.getByText('バックアップ・復元・ローカルデータ移行', { exact: true }).click(); await page.getByRole('button', { name: 'IndexedDBからの移行を確認' }).click();
    expect((await a.rpc('fleet_read_snapshot')).data).toEqual([]);
    page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'クラウドへ明示的に移行する' }).click(); await expect(page.locator('.record-card')).toHaveCount(1);
    await page.locator('.record-card').click(); await page.getByRole('button', { name: '編成を編集', exact: true }).click();
    await page.getByText('艦娘・装備を軽微に編集', { exact: true }).click(); await page.getByText('s3 朝雲改', { exact: true }).click();
    const newer = await a.rpc('fleet_write_batch', { p_writes: [{ record: { ...source, memo: '別画面で更新' }, expectedRevision: 1 }] }); expect(newer.error).toBeNull();
    await page.getByLabel('f3.s3 Lv', { exact: true }).fill('81'); await page.getByLabel('編成名', { exact: true }).click();
    await page.getByRole('button', { name: '変更を保存', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('更新済み');
    await expect(page.getByLabel('f3.s3 Lv', { exact: true })).toHaveValue('81');
    expect((await a.rpc('fleet_read_snapshot')).data[0].deck.f3.s3.lv).toBe(80);
    page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '編集を取り消す' }).click();
    await page.getByText('詳細を閉じる').click();await page.getByRole('button', { name: '一覧を再読み込み', exact: true }).click(); await page.locator('.record-card').click();
    await page.getByRole('button', { name: '編成を編集', exact: true }).click(); await page.getByText('艦娘・装備を軽微に編集', { exact: true }).click(); await page.getByText('s3 朝雲改', { exact: true }).click();
    await page.getByLabel('f3.s3 Lv', { exact: true }).fill('81'); await page.getByLabel('編成名', { exact: true }).click();
    const slowRead = '**/rest/v1/rpc/fleet_read_snapshot';
    const expired = '**/rest/v1/rpc/fleet_write_batch';
    await page.route(expired, route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST301', message: 'JWT expired (test)' }) }));
    await page.getByRole('button', { name: '変更を保存', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('認証の有効期限');
    await expect(page.getByLabel('f3.s3 Lv', { exact: true })).toHaveValue('81');
    expect((await a.rpc('fleet_read_snapshot')).data[0].deck.f3.s3.lv).toBe(80);
    await page.unroute(expired);
    await page.route(slowRead, async route => { await new Promise(resolve => setTimeout(resolve, 500)); await route.continue(); });
    const reread = page.waitForRequest(r => r.url().endsWith('/rpc/fleet_read_snapshot'));
    await page.getByRole('button', { name: '変更を保存', exact: true }).click(); await reread;
    await expect(page.getByRole('button', { name: 'v4 JSONをダウンロード' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '編成を編集', exact: true })).toBeVisible();
    await page.unroute(slowRead);
    const expectedDeck = structuredClone(source.deck) as any; expectedDeck.f3.s3.lv = 81;
    await page.getByText('その他の操作').click(); const exportFile = page.waitForEvent('download'); await page.getByRole('button', { name: 'v4 JSONをダウンロード' }).click(); expect(JSON.parse(readFileSync((await (await exportFile).path())!, 'utf8'))).toEqual(expectedDeck);
    await page.getByText('詳細を閉じる').click(); const backup = page.waitForEvent('download'); await page.getByRole('button', { name: '全ライブラリをバックアップ' }).click(); const backupText = readFileSync((await (await backup).path())!, 'utf8'); expect(backupText).not.toContain('user_id');
    const payload = JSON.parse(backupText); payload.records[0].name = '明示復元した編成'; payload.records[0].deck.f3.s3.lv = 82;
    await page.getByLabel('復元ファイル').setInputFiles({ name: 'library.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) }); await page.getByLabel('重複時の扱い').selectOption('replace');
    const fault = '**/rest/v1/rpc/fleet_write_batch'; await page.route(fault, route => route.abort('failed'));
    page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '確認して復元する' }).click(); await expect(page.getByRole('alert')).toContainText('通信・保存に失敗');
    expect((await a.rpc('fleet_read_snapshot')).data[0].name).toBe(source.name);
    await page.unroute(fault); page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '確認して復元する' }).click(); await expect(page.locator('.record-card')).toContainText('明示復元した編成');
    await page.getByRole('button', { name: 'ログアウト', exact: true }).click(); await expect(page.locator('.record-card')).toHaveCount(0); expect(await page.evaluate(k => localStorage.getItem(k), storageKey)).toBeNull();
    await expect(page.getByRole('button', { name: 'Googleでログイン', exact: true })).toBeEnabled();
    await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: storageKey, value: sessionB }); await page.reload();
    await expect(page.getByText(`ログイン中: ${sessionB.user.email}`, { exact: true })).toBeVisible(); await expect(page.locator('.record-card')).toHaveCount(0);
    await page.getByText('管理・設定').click();await page.getByText('バックアップ・復元・ローカルデータ移行', { exact: true }).click();
    const emptyBackup = page.waitForEvent('download'); await page.getByRole('button', { name: '全ライブラリをバックアップ' }).click(); expect(JSON.parse(readFileSync((await (await emptyBackup).path())!, 'utf8')).records).toEqual([]);
    await page.getByLabel('復元ファイル').setInputFiles({ name: 'user-a-backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
    page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '確認して復元する' }).click(); await expect(page.locator('.record-card')).toHaveCount(1);
    const owned = await b.from('fleets').select('id,user_id'); expect(owned.data).toEqual([{ id: source.id, user_id: sessionB.user.id }]);
    expect((await a.rpc('fleet_read_snapshot')).data[0].name).toBe('明示復元した編成');
    const localCount = await page.evaluate(() => new Promise<number>(resolve => { const req = indexedDB.open('kancolle-fleet-library-local-v1', 1); req.onsuccess = () => { const db = req.result; const count = db.transaction('fleets').objectStore('fleets').count(); count.onsuccess = () => { resolve(count.result); db.close(); }; }; })); expect(localCount).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('real-local-cloud.png'), fullPage: true });
  } finally {
    for (const c of [a, b]) { const { data } = await c.rpc('fleet_read_snapshot'); if (Array.isArray(data)) for (const r of data) await c.rpc('fleet_delete', { p_id: r.id, p_revision: r.revision }); await c.auth.signOut(); }
  }
});

test.describe('share transport', () => {
  test.use({ serviceWorkers: 'allow' });

  test('quick shared registration saves to the real local Supabase once and is visible in the library', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Chromium Web Share Target transport');
    const client = createClient(api, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signUp({
      email: `quick-${crypto.randomUUID()}@example.test`,
      password: `${crypto.randomUUID()}aA1!`,
    });
    if (error || !data.session) throw new Error(`Local signup failed: ${error?.code ?? 'no session'}`);
    await page.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), {
      key: storageKey, session: data.session,
    });
    const deck = { version: 4, f3: { s7: { id: '327', items: { i4: { id: 131, rf: '4', future: true } } } } };
    try {
      await page.goto('./');
      await sharePost(page, JSON.stringify(deck), true);
      const shareUrl = page.url();
      await page.reload();
      await expect(page.getByText('1艦隊を読み込みました。')).toBeVisible();
      expect((await client.rpc('fleet_read_snapshot')).data).toEqual([]);
      await page.getByRole('button', { name: 'ライブラリに保存' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'を登録しました。' })).toBeVisible();
      await page.getByRole('link', { name: '編成ライブラリを開く' }).click();
      await expect(page.locator('.record-card')).toHaveCount(1);
      await expect(page.locator('.record-card')).toContainText('未分類');
      await page.goto(shareUrl);
      await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toHaveCount(0);
      const saved = await client.rpc('fleet_read_snapshot');
      expect(saved.error).toBeNull();
      expect(saved.data).toHaveLength(1);
      expect(saved.data[0]).toMatchObject({ user_id: data.session.user.id, deck, fleet_labels: [] });
    } finally {
      const saved = await client.rpc('fleet_read_snapshot');
      if (Array.isArray(saved.data)) {
        for (const record of saved.data) await client.rpc('fleet_delete', { p_id: record.id, p_revision: record.revision });
      }
      await client.auth.signOut();
    }
  });
});

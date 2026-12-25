import { expect, test, type Page } from '@playwright/test';
import { sharePost } from '../share-post';

// Keep Playwright request routing independent of service worker pass-through.
test.use({ serviceWorkers: 'block' });

const A = '11111111-1111-4111-8111-111111111111'; const B = '22222222-2222-4222-8222-222222222222';
const KEY = 'fleet-library.auth.127.0.0.1:54329';
function session(id: string) {
  const token = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: id, role: 'authenticated', exp: 4102444800, aud: 'authenticated' })).toString('base64url')}.test`;
  return { access_token: token, refresh_token: `refresh-${id}`, expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id, aud: 'authenticated', role: 'authenticated', email: `${id === A ? 'alice' : 'bob'}@example.test`, app_metadata: {}, user_metadata: {} } };
}
const localRecord = () => ({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: '端末内の編成', deck: { version: 4, f3: { s7: { id: '327', items: { i4: { id: 131, rf: '4', future: true } } } } }, memo: 'ローカル原本', referenceUrls: [], labels: [{ kind: 'map', key: '11', name: '1-1' }], createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z', revision: 1 });
async function seed(page: Page, id: string) {
  await page.addInitScript(({ key, value }) => { if (!sessionStorage.getItem('auth-seeded')) { localStorage.setItem(key, JSON.stringify(value)); sessionStorage.setItem('auth-seeded', '1'); } }, { key: KEY, value: session(id) });
}
async function backend(page: Page) {
  const rows = new Map<string, any[]>([[A, []], [B, []]]); let fail = false; let loseResponse = false;
  await page.route('http://127.0.0.1:54329/**', async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    const token = request.headers().authorization?.split(' ')[1]; let uid = '';
    try { uid = JSON.parse(Buffer.from(token!.split('.')[1], 'base64url').toString()).sub; } catch { /* anon */ }
    const current = rows.get(uid) ?? [];
    const reply = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (request.url().includes('/auth/v1/logout')) return route.fulfill({ status: 204 });
    if (request.url().includes('/auth/v1/user')) return reply(session(uid).user);
    if (request.url().includes('/rest/v1/fleets?')) return reply(current);
    if (request.url().endsWith('/rpc/fleet_read_snapshot')) return reply(current);
    if (request.url().endsWith('/rpc/fleet_write_batch')) {
      if (fail) { fail = false; return reply({ code: '50000', message: 'private server detail' }, 503); }
      const writes = request.postDataJSON().p_writes;
      const next = structuredClone(current); const saved = [];
      for (const w of writes) {
        const index = next.findIndex((r: any) => r.id === w.record.id); const prev = next[index];
        if ((prev?.revision ?? null) !== w.expectedRevision) return reply({ code: '40001', message: 'conflict' }, 409);
        const r = w.record; const row = { id: r.id, user_id: uid, name: r.name, deck: r.deck, memo: r.memo, reference_urls: r.referenceUrls, fleet_labels: r.labels.map((l: any) => ({ kind: l.kind, label_key: l.key, name: l.name, user_id: uid, fleet_id: r.id })), created_at: prev?.created_at ?? new Date().toISOString(), updated_at: new Date().toISOString(), revision: (prev?.revision ?? 0) + 1 };
        if (index < 0) next.push(row); else next[index] = row; saved.push(row);
      }
      rows.set(uid, next);
      if (loseResponse) {
        loseResponse = false;
        return reply({ code: '50000', message: 'response lost after insert' }, 503);
      }
      return reply(saved);
    }
    return reply({ message: 'unexpected mock request' }, 404);
  });
  return { rows, failNext: () => { fail = true; }, loseNextWriteResponse: () => { loseResponse = true; } };
}
async function localSeed(page: Page) {
  await page.evaluate(async r => { await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('kancolle-fleet-library-local-v1', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('fleets', { keyPath: 'id' }); open.onerror = () => reject(open.error);
    open.onsuccess = () => { const db = open.result; const tx = db.transaction('fleets', 'readwrite'); tx.objectStore('fleets').put(r); tx.oncomplete = () => { db.close(); resolve(); }; };
  }); }, localRecord());
}
test('Google OAuth uses actual origin and base path (authorization response mocked)', async ({ page }) => {
  await backend(page); await page.goto('./');
  await expect(page.getByRole('button', { name: 'Googleでログイン' })).toBeVisible();
  const outgoing = page.waitForRequest(r => r.url().includes('/auth/v1/authorize'));
  await page.getByRole('button', { name: 'Googleでログイン' }).click();
  const url = new URL((await outgoing).url()); expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('redirect_to')).toBe('http://127.0.0.1:4179/kancolle-fleet-library/');
  expect(url.searchParams.get('code_challenge')).toBeTruthy();
});
test('explicit migration, scoped backup, failed restore protection, logout and account switch (API mocked)', async ({ page }, info) => {
  const mock = await backend(page); await seed(page, A); await page.goto('./'); await localSeed(page);
  await expect(page.getByText('ログイン中: alice@example.test')).toBeVisible();
  await expect(page.locator('.record-card')).toHaveCount(0);
  await page.getByText('管理・設定').click();await page.getByText('バックアップ・復元・ローカルデータ移行', { exact: true }).click();
  await page.getByRole('button', { name: 'IndexedDBからの移行を確認' }).click();
  await expect(page.getByText('ローカルデータは削除しません。', { exact: false })).toBeVisible();
  expect(mock.rows.get(A)).toHaveLength(0);
  page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'クラウドへ明示的に移行する' }).click();
  await expect(page.locator('.record-card')).toHaveCount(1); expect(mock.rows.get(A)).toHaveLength(1);
  const backup = page.waitForEvent('download'); await page.getByRole('button', { name: '全ライブラリをバックアップ' }).click();
  const file = await (await backup).path();
  const backupText = (await import('node:fs')).readFileSync(file!, 'utf8'); expect(backupText).not.toContain('user_id');
  await page.getByLabel('復元ファイル').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
  await page.getByLabel('重複時の扱い').selectOption('replace'); mock.failNext();
  page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '確認して復元する' }).click();
  await expect(page.getByRole('alert')).toContainText('クラウド通信・保存に失敗'); expect(mock.rows.get(A)).toHaveLength(1);
  expect(mock.rows.get(A)![0].revision).toBe(1);
  await page.getByRole('button', { name: 'ログアウト', exact: true }).click();
  await expect(page.locator('.record-card')).toHaveCount(0); await expect(page.getByText('端末内の編成', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Googleでログイン', exact: true })).toBeEnabled();
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: KEY, value: session(B) }); await page.reload();
  await expect(page.getByText('ログイン中: bob@example.test')).toBeVisible(); await expect(page.locator('.record-card')).toHaveCount(0);
  await page.getByText('管理・設定').click();await page.getByText('バックアップ・復元・ローカルデータ移行', { exact: true }).click();
  const bBackup = page.waitForEvent('download'); await page.getByRole('button', { name: '全ライブラリをバックアップ' }).click();
  const bText = (await import('node:fs')).readFileSync((await (await bBackup).path())!, 'utf8'); expect(JSON.parse(bText).records).toEqual([]);
  const retained = await page.evaluate(() => new Promise<number>(resolve => { const open = indexedDB.open('kancolle-fleet-library-local-v1', 1); open.onsuccess = () => { const db = open.result; const tx = db.transaction('fleets'); const q = tx.objectStore('fleets').count(); q.onsuccess = () => { resolve(q.result); db.close(); }; }; }));
  expect(retained).toBe(1);
  await page.screenshot({ path: info.outputPath('cloud-account.png'), fullPage: true }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('logout failure still removes browser credentials and visible data (API mocked)', async ({ page }) => {
  await backend(page); await seed(page, A); await page.goto('./');
  await expect(page.getByText('ログイン中: alice@example.test')).toBeVisible();
  await page.route('http://127.0.0.1:54329/auth/v1/logout*', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'offline' }) }));
  await page.getByRole('button', { name: 'ログアウト', exact: true }).click();
  await expect(page.getByText('ログイン中: alice@example.test')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('ログアウト通信に失敗');
  expect(await page.evaluate(key => localStorage.getItem(key), KEY)).toBeNull();
  await page.reload(); await expect(page.getByRole('button', { name: 'Googleでログイン' })).toBeVisible();
});

test('account actions wait for pending logout cleanup (API mocked)', async ({ page }) => {
  await backend(page); await seed(page, A); await page.goto('./');
  await expect(page.getByText('ログイン中: alice@example.test')).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('http://127.0.0.1:54329/auth/v1/logout*', async route => { await gate; await route.fulfill({ status: 204 }); });
  await page.getByRole('button', { name: 'ログアウト', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Googleでログイン', exact: true })).toBeDisabled();
  await expect(page.locator('.record-card')).toHaveCount(0);
  release();
  await expect(page.getByRole('button', { name: 'Googleでログイン', exact: true })).toBeEnabled();
  expect(await page.evaluate(key => localStorage.getItem(key), KEY)).toBeNull();
});

test('memo-only registration uses the same scoped cloud API (API mocked)', async ({ page }) => {
  const mock = await backend(page);
  await seed(page, A);
  await page.goto('./?action=quick-import');
  await page.getByRole('button', { name: 'JSONなしでメモを登録' }).click();
  await page.getByLabel('タイトル', { exact: true }).fill('記事の控え');
  await page.getByLabel('メモ', { exact: true }).fill('https://example.com/clip');
  await page.getByRole('button', { name: 'ライブラリに保存' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'を登録しました。' })).toBeVisible();
  expect(mock.rows.get(A)).toHaveLength(1);
  expect(mock.rows.get(A)![0].deck._fleetLibrary.kind).toBe('memo');
  expect(mock.rows.get(B)).toHaveLength(0);
  await page.goto('./');
  await page.getByRole('button', { name: /記事の控え/ }).click();
  await expect(page.getByRole('region', { name: '編成詳細' })).toContainText('https://example.com/clip');
  await expect(page.getByRole('button', { name: 'JSONをコピー' })).toHaveCount(0);
});

test('quick registration uses the scoped API and keeps recent labels separate (API mocked)', async ({ page }) => {
  const mock = await backend(page);
  await seed(page, A);
  const quick = './?action=quick-import';
  const source = JSON.stringify({ version: 4, f1: { s1: { id: 1, future: true } } });
  await page.goto(quick);
  await expect(page.getByText('ログイン中: alice@example.test')).toBeVisible();
  await page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' }).fill(source);
  await page.getByRole('button', { name: '編成を読み込む' }).click();
  await page.getByText('＋ 追加').click(); await page.getByRole('dialog').getByRole('button',{name:/1-1 鎮守府/}).click(); await page.getByText('1件を反映').click();
  await page.getByRole('button', { name: 'ライブラリに保存' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'を登録しました。' })).toBeVisible();
  expect(mock.rows.get(A)).toHaveLength(1);
  expect(mock.rows.get(A)![0].deck).toEqual(JSON.parse(source));
  expect(mock.rows.get(B)).toHaveLength(0);
  await page.goto(quick);
  await page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' }).fill(source);
  await page.getByRole('button', { name: '編成を読み込む' }).click();
  await expect(page.getByRole('button', { name: /＋ 1-1/ })).toBeVisible();
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: KEY, value: session(B) });
  await page.reload();
  await expect(page.getByText('ログイン中: bob@example.test')).toBeVisible();
  await page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' }).fill(source);
  await page.getByRole('button', { name: '編成を読み込む' }).click();
  await expect(page.getByRole('button', { name: /＋ 1-1/ })).toHaveCount(0);
});

test.describe('share transport', () => {
  test.use({ serviceWorkers: 'allow' });

  test('signed-out share resumes after OAuth and cannot transfer to a different account (API mocked)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Chromium Web Share Target transport');
    const mock = await backend(page);
    const base = 'http://127.0.0.1:4179/kancolle-fleet-library/';
    await page.route('http://127.0.0.1:54329/auth/v1/authorize?*', route => route.fulfill({
      status: 302, headers: { location: `${base}?code=synthetic-code` },
    }));
    await page.route('http://127.0.0.1:54329/auth/v1/token?*', route => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      return route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 204, headers })
        : route.fulfill({ headers, json: session(A) });
    });
    await page.goto('./');
    await sharePost(page, JSON.stringify({ version: 4, f1: { s1: { id: 1 } } }));
    const shareId = new URL(page.url()).searchParams.get('share');
    expect(shareId).toBeTruthy();
    await expect(page.getByText('共有した編成を開くには', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Googleでログイン' }).click();
    await expect(page.getByText('ログイン中: alice@example.test')).toBeVisible();
    await expect(page.getByText('1艦隊を読み込みました。')).toBeVisible();
    expect(new URL(page.url()).searchParams.get('share')).toBe(shareId);
    expect(mock.rows.get(A)).toHaveLength(0);

    await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: KEY, value: session(B) });
    await page.reload();
    await expect(page.getByText('ログイン中: bob@example.test')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('このアカウントでは開けません');
    await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toHaveCount(0);
    expect(mock.rows.get(B)).toHaveLength(0);

    await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: KEY, value: session(A) });
    await page.reload();
    await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toBeEnabled();
    mock.loseNextWriteResponse();
    await page.getByRole('button', { name: 'ライブラリに保存' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'を登録しました。' })).toBeVisible();
    expect(mock.rows.get(A)).toHaveLength(1);
    expect(mock.rows.get(A)![0].id).toBe(shareId);
  });
});

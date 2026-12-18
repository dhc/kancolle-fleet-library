import { expect, test } from '@playwright/test';
import { sharePost } from '../share-post';

const source = JSON.stringify({ version: 4, f1: { s1: { id: 1 } }, f2: { s1: { id: 2, future: true } } });

test('quick import rejects invalid clipboard data, falls back to paste and reuses a recent label', async ({ page }) => {
  await page.addInitScript(text => {
    let reads = 0;
    Object.defineProperty(navigator, 'clipboard', { value: {
      readText: async () => {
        if (sessionStorage.getItem('firstImportDone')) return text;
        if (++reads === 1) return '通常のテキスト';
        throw new Error('Clipboard permission denied');
      },
    } });
    Object.defineProperty(navigator, 'permissions', { value: { query: async () => ({ state: 'prompt' }) } });
  }, source);
  await page.goto('./?action=quick-import');
  await page.getByRole('button', { name: 'クリップボードから読み込む' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  const save = page.getByRole('button', { name: 'ライブラリに保存' });
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: 'クリップボードから読み込む' }).click();
  await expect(page.getByRole('alert')).toContainText('貼り付けてください');
  await page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' }).fill(source);
  await page.getByRole('button', { name: '編成を読み込む' }).click();
  await expect(page.getByText('2艦隊を読み込みました。')).toBeVisible();
  await page.getByRole('checkbox', { name: '第1艦隊' }).uncheck();
  await page.getByText('ラベルを追加・検索', { exact: true }).click();
  await page.getByRole('textbox', { name: '自由ラベル' }).fill('検証ラベル');
  await page.getByRole('button', { name: '自由ラベルを付与' }).click();
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'を登録しました。' })).toBeVisible();
  await page.getByRole('link', { name: '編成ライブラリを開く' }).click();
  await expect(page.locator('.record-card')).toContainText('第2艦隊');
  await expect(page.locator('.record-card')).toContainText('検証ラベル');

  await page.evaluate(() => sessionStorage.setItem('firstImportDone', 'yes'));
  await page.getByRole('link', { name: '編成の簡易登録' }).click();
  await page.getByRole('button', { name: 'クリップボードから読み込む' }).click();
  await expect(page.getByText('2艦隊を読み込みました。')).toBeVisible();
  const recent = page.getByRole('button', { name: '検証ラベル', exact: true });
  await recent.click();
  await expect(recent).toHaveAttribute('aria-pressed', 'true');
  await recent.click();
  await expect(recent).toHaveAttribute('aria-pressed', 'false');
  await save.click();
  await page.getByRole('link', { name: '編成ライブラリを開く' }).click();
  await expect(page.locator('.record-card')).toHaveCount(2);
  await expect(page.locator('.record-card').filter({ hasText: '未分類' })).toHaveCount(1);
});

test('quick import keeps consumed clipboard data out until explicitly requested', async ({ page, request }) => {
  await page.addInitScript(text => {
    Object.defineProperty(document, 'hasFocus', { value: () => true });
    Object.defineProperty(navigator, 'permissions', { value: { query: async () => ({ state: 'granted' }) } });
    Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => text } });
  }, source);
  const response = await request.get('./manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.id).toBe('./');
  expect(manifest.start_url).toBe('./?action=quick-import');
  await page.goto(new URL(manifest.start_url, response.url()).href);
  await expect(page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toBeDisabled();
  await page.getByRole('button', { name: 'クリップボードから読み込む' }).click();
  await expect(page.getByText('2艦隊を読み込みました。')).toBeVisible();
  await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toBeEnabled();
  await page.getByRole('button', { name: 'ライブラリに保存' }).click();
  await expect(page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toBeDisabled();
  await page.getByRole('button', { name: '取り消してライブラリへ' }).click();
  await page.getByRole('link', { name: '編成の簡易登録' }).click();
  await expect(page.getByRole('textbox', { name: 'デッキビルダー v4 JSON' })).toHaveValue('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('worker receives text and JSON file posts, then discards saved, cancelled and expired shares', async ({ page, request, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium Web Share Target transport');
  await page.goto('./');
  const response = await request.get('./manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.shortcuts.map((entry: { url: string }) => entry.url)).toEqual(['./?action=quick-import', './']);
  expect(manifest.share_target.action).toBe('./share-target');

  await sharePost(page, source);
  const sharedUrl = page.url();
  expect(sharedUrl).not.toContain('version');
  await page.reload();
  await expect(page.getByText('2艦隊を読み込みました。')).toBeVisible();
  await page.getByRole('button', { name: 'ライブラリに保存' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'を登録しました。' })).toBeVisible();
  await page.goto(sharedUrl);
  await expect(page.getByRole('alert')).toContainText('期限が切れた');
  await expect(page.getByRole('button', { name: 'ライブラリに保存' })).toBeDisabled();
  await page.goto('./');
  await expect(page.locator('.record-card')).toHaveCount(1);

  await sharePost(page, source, true);
  const fileUrl = page.url();
  await expect(page.getByText('2艦隊を読み込みました。')).toBeVisible();
  await page.getByRole('button', { name: '取り消してライブラリへ' }).click();
  await expect(page.locator('.record-card')).toHaveCount(1);
  await page.goto(fileUrl);
  await expect(page.getByRole('alert')).toContainText('期限が切れた');

  await sharePost(page, source);
  await expect(page.getByText('2艦隊を読み込みました。')).toBeVisible();
  await page.evaluate(async id => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('fleet-library.share:/kancolle-fleet-library/');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('drafts', 'readwrite');
        const drafts = tx.objectStore('drafts');
        const get = drafts.get(id!);
        get.onsuccess = () => drafts.put({ ...get.result, expiresAt: 1 });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
    });
  }, new URL(page.url()).searchParams.get('share'));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('期限が切れた');
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});

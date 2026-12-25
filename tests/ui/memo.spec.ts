import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('save an article memo without JSON, find it by purpose, edit and back it up', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: '海域', exact: true }).click();
  await page.getByLabel('目的検索').fill('1-1');
  await page.getByRole('button', { name: /1-1 鎮守府正面海域/ }).click();
  await page.getByRole('button', { name: '編成を追加（この目的）' }).click();
  await page.getByRole('button', { name: 'JSONなしでメモを登録' }).click();
  await page.getByLabel('タイトル', { exact: true }).fill('攻略記事クリップ');
  await page.getByLabel('メモ', { exact: true }).fill('あとで試す https://example.com/article');
  await page.getByRole('button', { name: 'ライブラリに保存' }).click();
  const detail = page.getByRole('region', { name: '編成詳細' });
  await expect(detail).toContainText('攻略記事クリップ');
  await expect(detail.getByRole('link', { name: 'https://example.com/article' })).toHaveAttribute('href', 'https://example.com/article');
  await expect(detail.locator('.detail-deck')).toHaveCount(0);
  await expect(detail.getByRole('button', { name: 'JSONをコピー' })).toHaveCount(0);
  await detail.getByRole('button', { name: '編成を編集' }).click();
  await page.getByLabel('メモ', { exact: true }).fill('検討済み https://example.com/article');
  await expect(page.getByText('艦娘・装備を軽微に編集', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '変更を保存' }).click();
  await expect(detail.getByRole('button', { name: '編成を編集' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /攻略記事クリップ/ }).click();
  await expect(detail).toContainText('検討済み');
  await expect(detail).toContainText('1-1');
  await page.getByText('詳細を閉じる', { exact: true }).click();
  await page.getByText('管理・設定').click();
  await page.getByText('バックアップ・復元', { exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '全ライブラリをバックアップ' }).click();
  const backup = JSON.parse(readFileSync((await (await download).path())!, 'utf8'));
  expect(backup.records[0].memo).toBe('検討済み https://example.com/article');
  expect(backup.records[0].deck._fleetLibrary.kind).toBe('memo');
});

test('memo save failure retains text and cancellation does not create a record', async ({ page }) => {
  await page.goto('./?action=quick-import');
  await page.getByRole('button', { name: 'JSONなしでメモを登録' }).click();
  await page.getByLabel('メモ', { exact: true }).fill('消さない記事メモ');
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.getByRole('button', { name: 'ライブラリに保存' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('メモ', { exact: true })).toHaveValue('消さない記事メモ');
  await page.getByRole('button', { name: '取り消してライブラリへ' }).click();
  await expect(page.locator('.record-card')).toHaveCount(0);
});

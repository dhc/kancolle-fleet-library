import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
test('local backup and restore skip/copy with no implicit deletion', async ({ page }) => {
  await page.goto('./');await page.getByRole('button',{name:'編成を追加',exact:true}).click(); await page.getByLabel('デッキビルダー v4 JSON（最大1 MiB）').fill(readFileSync('tests/fixtures/deckbuilder/logbook-v4.json', 'utf8'));
  await page.getByRole('button', { name: '編成を読み込む', exact: true }).click(); await page.getByRole('button', { name: 'ライブラリに保存', exact: true }).click();
  await expect(page.locator('.record-card')).toHaveCount(1);
  await page.getByText('詳細を閉じる',{exact:true}).click();await page.getByText('管理・設定').click();await page.getByText('バックアップ・復元', { exact: true }).click();
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: '全ライブラリをバックアップ' }).click(); const bytes = readFileSync((await (await download).path())!);
  await page.getByLabel('復元ファイル').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: bytes });
  page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '確認して復元する' }).click(); await expect(page.locator('.record-card')).toHaveCount(1);
  await page.getByLabel('復元ファイル').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: bytes }); await page.getByLabel('重複時の扱い').selectOption('copy');
  page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '確認して復元する' }).click(); await expect(page.locator('.record-card')).toHaveCount(2);
  await page.getByLabel('復元ファイル').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{invalid') });
  await expect(page.getByRole('alert')).toContainText('読み取れません'); await expect(page.locator('.record-card')).toHaveCount(2);
});

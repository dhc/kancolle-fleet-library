import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync('tests/fixtures/deckbuilder/logbook-v4.json', 'utf8'));
for (const count of [100, 500]) test(`performance with ${count} synthetic records`, async ({ page }, info) => {
  test.setTimeout(60000);
  await page.goto('./');
  await page.evaluate(async ({ count, raw }) => {
    const records = Array.from({ length: count }, (_, i) => ({ id: crypto.randomUUID(), name: `性能試験 ${i}`, deck: raw, memo: `周回用 ${i}`, labels: [{ kind: 'map', key: '11', name: '1-1 鎮守府正面海域' }], referenceUrls: [], createdAt: '2026-12-03T00:00:00Z', updatedAt: '2026-12-03T00:00:00Z', revision: 1 }));
    await new Promise<void>((resolve, reject) => { const req = indexedDB.open('kancolle-fleet-library-local-v1', 1); req.onupgradeneeded = () => req.result.createObjectStore('fleets', { keyPath: 'id' }); req.onerror = () => reject(req.error); req.onsuccess = () => { const db = req.result; const tx = db.transaction('fleets', 'readwrite'); records.forEach(r => tx.objectStore('fleets').put(r)); tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => reject(tx.error); }; });
  }, { count, raw });
  const loadStart = Date.now(); await page.reload(); await expect(page.locator('.record-card')).toHaveCount(count); const loadMs = Date.now() - loadStart;
  const searchStart = Date.now(); await page.getByLabel('ライブラリ検索').fill(`性能試験 ${count - 1}`); await expect(page.locator('.record-card')).toHaveCount(1); const searchMs = Date.now() - searchStart;
  const detailStart = Date.now(); await page.locator('.record-card').click(); await expect(page.getByRole('heading', { name: '朝雲改', exact: true })).toBeVisible(); const detailMs = Date.now() - detailStart;
  console.log(JSON.stringify({ performance: true, browser: info.project.name, count, loadMs, searchMs, detailMs }));
  await info.attach('performance.json', { body: JSON.stringify({ count, loadMs, searchMs, detailMs }), contentType: 'application/json' });
  expect(loadMs).toBeLessThan(10000); expect(searchMs).toBeLessThan(2500); expect(detailMs).toBeLessThan(3000);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('returning to the list preserves its scroll offset and query',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:'編成を追加'}).click();
 await page.getByLabel('デッキビルダー v4 JSON（最大1 MiB）').fill(JSON.stringify(raw));
 await page.getByRole('button',{name:'編成を読み込む'}).click();
 await page.getByLabel('編成名',{exact:true}).fill('位置確認');
 await page.getByLabel('登録単位').selectOption('individual');
 await page.getByLabel('ライブラリに保存').click();
 await page.getByText('詳細を閉じる').click();
 await page.setViewportSize({width:375,height:550});
 await page.getByLabel('ライブラリ検索').fill('位置確認');
 const list=page.locator('main.panes');
 await page.locator('.record-card').last().scrollIntoViewIfNeeded();
 const offset=await list.evaluate(el=>el.scrollTop);
 expect(offset).toBeGreaterThan(0);
 await page.locator('.record-card').last().click();
 await page.getByText('詳細を閉じる').click();
 await expect(page.getByLabel('ライブラリ検索')).toHaveValue('位置確認');
 await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBe(offset);
});

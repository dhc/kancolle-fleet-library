import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
const source = JSON.parse(readFileSync('tests/fixtures/deckbuilder/logbook-v4.json', 'utf8'));
source.f3.s3.future = { retained: true };
source.f3.s3.items.i4.extension = ['keep', 1];
async function importFixture(page: import('@playwright/test').Page) {
  await page.getByLabel('デッキビルダー v4 JSON（最大1 MiB）').fill(JSON.stringify(source));
  await page.getByRole('button', { name: '編成を読み込む', exact: true }).click();
}

test('remove individual fleets, cancel the draft, then save and export the remaining fleet', async ({ page }) => {
  await page.goto('./');await page.getByRole('button',{name:'編成を追加',exact:true}).click(); await importFixture(page);
  await page.getByRole('button', { name: 'ライブラリに保存', exact: true }).click();
  const detail = page.getByRole('region', { name: '編成詳細' });
  await detail.getByRole('button', { name: '編成を編集', exact: true }).click();
  await page.getByText('艦娘・装備を軽微に編集', { exact: true }).click();
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: '第2艦隊を削除', exact: true }).click();
  await expect(page.getByRole('heading', { name: '第2艦隊の編集', exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '第2艦隊を削除', exact: true }).click();
  await expect(page.getByRole('heading', { name: '第2艦隊の編集', exact: true })).toHaveCount(0);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '編集を取り消す', exact: true }).click();
  await expect(detail.getByRole('region', { name: '第2艦隊', exact: true })).toBeVisible();
  await detail.getByRole('button', { name: '編成を編集', exact: true }).click();
  await page.getByText('艦娘・装備を軽微に編集', { exact: true }).click();
  for (const n of [2, 3, 4]) {
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: `第${n}艦隊を削除`, exact: true }).click();
  }
  await expect(page.getByRole('button', { name: '第1艦隊を削除', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '変更を保存', exact: true }).click();
  await expect(detail.getByRole('button', { name: '編成を編集', exact: true })).toBeVisible();
  await expect(detail.getByRole('region', { name: '第2艦隊', exact: true })).toHaveCount(0);
  await page.reload(); await page.locator('.record-card').click();
  await page.getByText('保存済みJSONを見る', { exact: true }).click();
  expect(JSON.parse(await page.getByLabel('保存済みJSON').inputValue())).toEqual({ version: source.version, f1: source.f1 });
  await page.getByText('その他の操作').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'v4 JSONをダウンロード', exact: true }).click();
  expect(JSON.parse(readFileSync((await (await download).path())!, 'utf8'))).toEqual({ version: source.version, f1: source.f1 });
});
test('register from map, cross-label lookup, edit and export without unrelated data loss', async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('./');
  await page.getByRole('navigation').getByRole('button', { name: '海域', exact: true }).click();
  await page.getByLabel('目的検索').fill('1-1');
  await page.getByRole('button', { name: /1-1 鎮守府正面海域/ }).click();
  await page.getByRole('button', { name: '編成を追加（この目的）' }).click();
  await importFixture(page);
  await expect(page.getByLabel('付与ラベル')).toContainText('1-1');
  await page.getByLabel('編成名', { exact: true }).fill('毎週の編成');
  await page.getByText('＋ 追加',{exact:true}).last().click();
  await page.getByRole('dialog').getByText('任務',{exact:true}).click();
  await page.getByRole('region', { name: '編成登録' }).getByLabel('目的検索').fill('214');
  await page.getByRole('region', { name: '編成登録' }).getByRole('button', { name: /Bw1 あ号作戦/ }).click();
  await page.getByText('2件を反映').click();await page.getByLabel('メモ',{exact:true}).fill('月曜の周回用');
  await page.getByRole('button', { name: 'ライブラリに保存', exact: true }).click();
  await expect(page.getByRole('region', { name: '編成詳細' })).toContainText('毎週の編成');
  await page.reload();
  await page.getByRole('navigation').getByRole('button', { name: '任務', exact: true }).click();
  await page.getByLabel('任務周期').selectOption('weekly');
  await page.getByLabel('目的検索').fill('214');
  await page.getByRole('button', { name: /Bw1 あ号作戦.*1件/ }).click();
  await page.getByRole('button', { name: /毎週の編成/ }).click();
  await expect(page.getByRole('heading', { name: '朝雲改', exact: true })).toBeVisible();
  const detail = page.getByRole('region', { name: '編成詳細' });
  const rows = detail.locator('.detail-ship');
  await expect(rows.first().locator('.detail-equipment ol')).toBeVisible();
  await expect(detail).toContainText('速力');
  await expect(detail).toContainText('熟練');
  const blocks = await rows.evaluateAll(elements => elements.map(element => {
    const row = element.getBoundingClientRect();
    const left = element.querySelector('.detail-ship-info')!.getBoundingClientRect();
    const right = element.querySelector('.detail-equipment')!.getBoundingClientRect();
    return { top: row.top, bottom: row.bottom, left: left.right, right: right.left };
  }));
  await detail.screenshot({ path: info.outputPath('detail.png') });
  expect(blocks.every(block => block.left <= block.right), JSON.stringify(blocks)).toBe(true);
  // Adjacent grid edges can differ by a fractional CSS pixel between engines.
  expect(blocks.every((block, i) => !i || block.top >= blocks[i - 1].bottom - 0.5), JSON.stringify(blocks)).toBe(true);
  await page.getByRole('button', { name: '編成を編集', exact: true }).click();
  await page.getByText('艦娘・装備を軽微に編集', { exact: true }).click();
  await page.getByText('s3 朝雲改', { exact: true }).click();
  await page.getByLabel('f3.s3 Lv', { exact: true }).fill('81');
  await page.getByLabel('編成名', { exact: true }).click();
  await page.getByRole('button', { name: '変更を保存', exact: true }).click();
  await expect(page.getByRole('button', { name: '編成を編集', exact: true })).toBeVisible();
  await page.getByText('保存済みJSONを見る', { exact: true }).click();
  const expected = structuredClone(source); expected.f3.s3.lv = 81;
  expect(JSON.parse(await page.getByLabel('保存済みJSON').inputValue())).toEqual(expected);
  await page.getByText('その他の操作').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'v4 JSONをダウンロード', exact: true }).click();
  expect(JSON.parse(readFileSync((await (await download).path())!, 'utf8'))).toEqual(expected);
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { (window as any).copiedDeck = text; } } }); });
  await page.getByRole('button', { name: 'JSONをコピー', exact: true }).click();
  expect(JSON.parse(await page.evaluate(() => (window as any).copiedDeck))).toEqual(expected);
  await page.screenshot({ path: info.outputPath('library.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
test('unclassified individual saves, memo and map labels, duplicate, search and confirmed deletion', async ({ page }) => {
  await page.goto('./');await page.getByRole('button',{name:'編成を追加',exact:true}).click(); await importFixture(page);
  await page.getByRole('checkbox', { name: '第1艦隊' }).uncheck();
  await page.getByRole('checkbox', { name: '第2艦隊' }).uncheck();
  await page.getByRole('checkbox', { name: '第4艦隊' }).uncheck();
  await expect(page.getByLabel('登録単位')).toHaveCount(0);
  await page.getByRole('button', { name: 'ライブラリに保存', exact: true }).click();
  await page.getByRole('button', { name: '詳細を閉じる', exact: true }).click();
  await page.getByLabel('未分類のみ').check();
  await expect(page.locator('.record-card')).toHaveCount(1);
  await page.locator('.record-card').click();
  await page.getByText('その他の操作').click();await page.getByRole('button', { name: '複製', exact: true }).click();
  await expect(page.locator('.record-card')).toHaveCount(2);
  await page.getByRole('button', { name: '編成を編集', exact: true }).click();
  await page.getByText('＋ 追加',{exact:true}).last().click();
  await page.getByRole('dialog').getByRole('button',{name:/1-1 鎮守府/}).click();
  await page.getByText('1件を反映').click();
  await page.getByLabel('メモ',{exact:true}).fill('ＥＯ https://example.org/path');

  await page.getByRole('button', { name: '変更を保存', exact: true }).click();
  await expect(page.locator('.record-card')).toHaveCount(1);
  await expect(page.getByRole('link',{name:'https://example.org/path'})).toBeVisible();await page.getByText('詳細を閉じる',{exact:true}).click();await page.getByLabel('未分類のみ').uncheck();
  await page.getByLabel('ライブラリ検索').fill('eo');
  await expect(page.locator('.record-card')).toHaveCount(1);
  await page.locator('.record-card').click();await page.getByText('その他の操作').click();page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: '削除', exact: true }).click();
  await expect(page.getByRole('region', { name: '編成詳細' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '削除', exact: true }).click();
  await expect(page.locator('.record-card')).toHaveCount(0);
});
test('expedition context and storage failure retain registration input', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('navigation').getByRole('button', { name: '遠征', exact: true }).click();
  await page.getByLabel('遠征区分').selectOption('combat'); await page.getByLabel('月次のみ').check();
  await page.getByLabel('目的検索').fill('D2'); await page.getByRole('button', { name: /D2 西方潜水艦作戦/ }).click();
  await page.getByRole('button', { name: '編成を追加（この目的）' }).click(); await importFixture(page);
  await expect(page.getByLabel('付与ラベル')).toContainText('D2');
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.getByRole('button', { name: 'ライブラリに保存', exact: true }).click();
  await expect(page.getByRole('region', { name: '編成登録' }).getByRole('alert')).toContainText('ローカル保存に失敗');
  await expect(page.getByLabel('編成名', { exact: true })).not.toHaveValue('');
  await expect(page.locator('.choice')).toHaveCount(4);
});

test('registration completion and confirmed cancellation leave a fresh form', async ({ page }) => {
  await page.goto('./');await page.getByRole('button',{name:'編成を追加',exact:true}).click(); await importFixture(page);
  await page.getByLabel('編成名', { exact: true }).fill('保存する編成');
  await page.getByRole('button', { name: 'ライブラリに保存', exact: true }).click();
  await expect(page.getByRole('region', { name: '編成登録' })).toHaveCount(0);
  await expect(page.getByLabel('デッキビルダー v4 JSON（最大1 MiB）')).toHaveCount(0);
  await page.getByRole('button', { name: '編成を追加', exact: true }).click();
  await expect(page.getByLabel('デッキビルダー v4 JSON（最大1 MiB）')).toHaveValue('');
  await importFixture(page);
  await page.getByLabel('編成名', { exact: true }).fill('取り消す編成');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: '登録を取り消す', exact: true }).click();
  await expect(page.getByLabel('編成名', { exact: true })).toHaveValue('取り消す編成');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: '登録を取り消す', exact: true }).click();
  await expect(page.getByRole('region', { name: '編成登録' })).toHaveCount(0);
  await expect(page.locator('.record-card')).toHaveCount(1);
  await page.getByRole('button', { name: '編成を追加', exact: true }).click();
  await expect(page.getByLabel('デッキビルダー v4 JSON（最大1 MiB）')).toHaveValue('');
  await importFixture(page);
  await expect(page.getByLabel('編成名', { exact: true })).not.toHaveValue('取り消す編成');
});
test('unsaved navigation is confirmed and unsupported storage does not reset data', async ({ page }) => {
  await page.goto('./');await page.getByRole('button',{name:'編成を追加',exact:true}).click(); await importFixture(page);
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByText('登録を取り消す').click();
  await expect(page.locator('.choice')).toHaveCount(4);
  page.once('dialog', dialog => dialog.accept());await page.getByText('登録を取り消す').click();
  await page.getByRole('navigation').getByRole('button', { name: '海域', exact: true }).click();
  await expect(page.getByRole('heading', { name: '海域から取り出す' })).toBeVisible();
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('IndexedDB保存を利用できません');
  await expect(page.getByRole('button', { name: '編成を追加', exact: true })).toBeDisabled();
});

test('paste, choose individual saves and cancel a multi-tab label draft',async({page})=>{
 await page.goto('./');
 await page.locator('.add').click();
 await page.locator('.intake textarea').evaluate((el,text)=>{
 const data=new DataTransfer();data.setData('text/plain',text);
 const event=new Event('paste',{bubbles:true,cancelable:true}); Object.defineProperty(event,'clipboardData',{value:data}); el.dispatchEvent(event);
 },JSON.stringify(source));
 await expect(page.getByLabel('メモ',{exact:true})).toBeVisible();
 await expect(page.getByText('参考URL')).toHaveCount(0);
 await page.getByLabel('登録単位').selectOption('individual');
 await page.locator('.metadata .link').first().click();
 const dialog=page.getByRole('dialog');
 await dialog.getByRole('button',{name:/4-5 /}).click();
 await dialog.getByText('任務',{exact:true}).click();
 await dialog.getByLabel('目的検索').fill('あ号');
 await dialog.getByRole('button',{name:/Bw1 あ号作戦/}).click();
 await expect(dialog.getByText('2件を反映')).toBeVisible();
 await dialog.getByText('キャンセル').click();
 await expect(page.getByLabel('付与ラベル')).not.toContainText('あ号');
 await page.getByLabel('ライブラリに保存').click();
 await page.getByText('詳細を閉じる').click();
 await expect(page.locator('.record-card')).toHaveCount(4);
});

test('six ships and their extra slots fit above the phone toolbar', async ({page}) => {
  await page.setViewportSize({width:402,height:710});
  await page.goto('./');
  await page.getByRole('button',{name:'編成を追加'}).click();
  const f1 = Object.fromEntries(Array.from({length:6}, (_,i)=>['s'+(i+1),{
    id:229, lv:100, items:{i1:{id:296,rf:10},i2:{id:3},i3:{id:122},ix:{id:71}}
  }]));
  await page.locator('.intake textarea').fill(JSON.stringify({version:4,f1}));
  await page.getByRole('button',{name:'編成を読み込む'}).click();
  await page.getByLabel('メモ',{exact:true}).fill('確認用のメモ。'.repeat(30));
  await page.getByLabel('ライブラリに保存').click();
  const detail = page.locator('#record-detail');
  await expect(detail.locator('.extra-slot')).toHaveCount(6);
  expect(await detail.evaluate(el=>{
    const top=el.querySelector('.section-heading')!.getBoundingClientRect().bottom;
    const bottom=el.querySelector('.dock')!.getBoundingClientRect().top;
    return el.scrollTop===0 && [...el.querySelectorAll('.detail-ship')].every(row=>{
      const box=row.getBoundingClientRect();
      return box.top>=top && box.bottom<=bottom && row.scrollWidth<=row.clientWidth;
    });
  })).toBe(true);
});

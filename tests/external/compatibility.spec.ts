import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { exportOriginal, parseDeck } from '../../src/deck';
import { changeDeck } from '../../src/deck-editor';

for (const source of ['logbook', 'kcanotify']) for (const edited of [false, true]) {
  const deck = parseDeck(readFileSync(`tests/fixtures/deckbuilder/${source}-v4.json`, 'utf8'));
  const output = exportOriginal(edited ? parseDeck(JSON.stringify(changeDeck(deck.raw, { type: 'field', fleet: 'f3', ship: 's3', field: 'lv', value: '81' }))) : deck);
  test(`作戦室: ${source} ${edited ? 'edited' : 'original'} export`, async ({ page }, info) => {
    await page.goto(`https://jervis.vercel.app/?predeck=${encodeURIComponent(output)}`);
    await page.getByText('F3', { exact: true }).click();
    await expect(page.getByText('朝雲改', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(`Lv${edited ? 81 : 80}`, { exact: true }).first()).toBeVisible();
    await expect(page.getByText('ドラム缶(輸送用)', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('25mm三連装機銃 集中配備', { exact: false }).first()).toBeVisible();
    await page.screenshot({ path: info.outputPath('jervis.png'), fullPage: true });
  });
  test(`制空権シミュレータ: ${source} ${edited ? 'edited' : 'original'} export`, async ({ page }, info) => {
    await page.goto('https://noro6.github.io/kc-web/#/');
    await page.locator('textarea').fill(output);
    await page.getByRole('button', { name: ' appended action', exact: true }).click();
    const selection = page.getByRole('dialog').filter({ hasText: '艦隊選択' });
    for (const fleet of [2, 3, 4]) await selection.getByText(`第${fleet}艦隊`, { exact: true }).click();
    await selection.getByRole('button', { name: '取込', exact: true }).click();
    await page.waitForURL('**/#/aircalc');
    await expect(page.getByText('Lv99', { exact: true }).first()).toBeVisible();
    await page.getByRole('tab', { name: '第3艦隊', exact: true }).click();
    await expect(page.getByText('朝雲改', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(`Lv${edited ? 81 : 80}`, { exact: true }).first()).toBeVisible();
    await expect(page.getByText('ドラム缶(輸送用)', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('25mm三連装機銃 集中配備', { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: info.outputPath('aircalc.png'), fullPage: true });
  });
}

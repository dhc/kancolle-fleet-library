import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { readFileSync } from 'node:fs';
import { IndexedDbFleetRepository } from '../../src/repository';
import { customLabel, filterRecords, importInputs, newRecord, normalizeLabels, updatedRecord } from '../../src/library';
import { parseDeck } from '../../src/deck';
import { changeDeck, removeFleet } from '../../src/deck-editor';
// @ts-expect-error Build-time JS module.
import { expeditionClass, questPeriod } from '../../scripts/classification.mjs';
const deck = parseDeck(readFileSync('tests/fixtures/deckbuilder/logbook-v4.json', 'utf8'));
const input = () => ({ name: '朝雲の編成', deck: structuredClone(deck.raw), memo: 'ルート固定', referenceUrls: [], labels: [] });
const label = { kind: 'map' as const, key: '11', name: '1-1 鎮守府正面海域' };
describe('library domain', () => {
  it('allows unclassified records, normalizes labels and searches all words', () => {
    expect(newRecord(input()).labels).toEqual([]);
    const r = newRecord({ ...input(), labels: [label, customLabel(' ＥＯ  '), customLabel('eo')] });
    expect(r.labels).toHaveLength(2);
    expect(filterRecords([r], '朝雲 固定', label)).toHaveLength(1);
    expect(filterRecords([r], 'ＥＯ')).toHaveLength(1);
    expect(filterRecords([r], '', undefined, true)).toHaveLength(0);
    expect(normalizeLabels([label, label])).toHaveLength(1);
  });
  it('imports sets and individual fleets without renumbering or leaking unselected fleets', () => {
    const m = { name: '海域編成', memo: '', referenceUrls: [], labels: [label] };
    const set = importInputs(deck, ['f2', 'f3'], 'set', m);
    expect(Object.keys(set[0].deck)).toEqual(['version', 'f2', 'f3']);
    const individual = importInputs(deck, ['f2', 'f3'], 'individual', m);
    expect(individual).toHaveLength(2);
    expect(individual[1].name).toBe('海域編成 第3艦隊');
    expect(individual.every(i => i.labels[0].key === '11')).toBe(true);
    expect(() => importInputs(parseDeck(JSON.stringify({ ...deck.raw, a1: {} })), ['f2'], 'set', m)).toThrow('メタデータ');
  });
  it('rejects dangerous URLs and invalid inputs', () => {
    expect(() => newRecord({ ...input(), referenceUrls: ['javascript:alert(1)'] })).toThrow('http/https');
    expect(() => newRecord({ ...input(), name: '' })).toThrow('編成名');
    expect(() => customLabel(' ')).toThrow();
    expect(newRecord({ ...input(), referenceUrls: ['https://example.com', ''] }).referenceUrls).toEqual(['https://example.com']);
  });
});
describe('IndexedDB adapter', () => {
  it('persists across adapter instances, updates with revision, duplicates and deletes', async () => {
    const factory = new IDBFactory(); const repo = new IndexedDbFleetRepository(factory);
    const r = newRecord(input()); await repo.putMany([{ record: r, expectedRevision: null }]);
    const second = new IndexedDbFleetRepository(factory);
    expect(await second.list()).toEqual([r]);
    const update = updatedRecord(r, { ...r, labels: [label] });
    await second.putMany([{ record: update, expectedRevision: 1 }]);
    const clone = newRecord({ ...update, name: '複製' });
    await repo.putMany([{ record: clone, expectedRevision: null }]);
    expect((await repo.list()).map(r => r.deck)).toEqual([update.deck, clone.deck]);
    await repo.remove(update.id, 2); expect(await repo.list()).toEqual([clone]);
  });
  it('rolls back the whole batch when one revision conflicts', async () => {
    const repo = new IndexedDbFleetRepository(new IDBFactory());
    const a = newRecord(input()); const b = newRecord(input());
    await repo.putMany([{ record: a, expectedRevision: null }]);
    await expect(repo.putMany([{ record: b, expectedRevision: null }, { record: a, expectedRevision: null }])).rejects.toThrow('別の画面');
    expect(await repo.list()).toEqual([a]);
    await expect(repo.remove(a.id, 99)).rejects.toThrow('別の画面');
    expect(await repo.list()).toEqual([a]);
  });
  it('does not overwrite corrupt existing records', async () => {
    const factory = new IDBFactory(); const repo = new IndexedDbFleetRepository(factory); const r = newRecord(input());
    await repo.putMany([{ record: r, expectedRevision: null }]);
    await new Promise<void>((resolve, reject) => { const req = factory.open('kancolle-fleet-library-local-v1', 1); req.onerror = () => reject(req.error); req.onsuccess = () => { const db = req.result; const tx = db.transaction('fleets', 'readwrite'); tx.objectStore('fleets').put({ id: r.id, revision: 1, deck: { version: 3 } }); tx.oncomplete = () => { db.close(); resolve(); }; }; });
    await expect(repo.list()).rejects.toThrow('既存データは変更');
    await expect(repo.putMany([{ record: updatedRecord(r, r), expectedRevision: 1 }])).rejects.toThrow();
  });
});
describe('surgical deck editing', () => {
  it('removes only the requested fleet without renumbering or mutating retained data', () => {
    const raw = { version: 4, hqlv: '120', f1: { s1: { id: '1', future: ['keep'] } }, f2: { extra: 'remove' }, f4: { s7: { id: 2, items: { ix: { id: '3' } } } } };
    expect(removeFleet(raw, 'f2')).toEqual({ version: 4, hqlv: '120', f1: raw.f1, f4: raw.f4 });
    expect(raw.f2).toEqual({ extra: 'remove' });
    expect(removeFleet(removeFleet(raw, 'f2'), 'f1')).toEqual({ version: 4, hqlv: '120', f4: raw.f4 });
  });
  it('protects the final fleet and metadata with unknown fleet associations', () => {
    expect(() => removeFleet({ version: 4, f1: {} }, 'f1')).toThrow('1艦隊');
    expect(() => removeFleet({ version: 4, f1: {}, f2: {}, a1: { fleet: 'f2' } }, 'f2')).toThrow('メタデータ');
    expect(() => removeFleet({ version: 4, f1: {} }, 'f2')).toThrow('ありません');
  });
  it('changes one field only and keeps string representations and unknown information', () => {
    const raw = structuredClone(deck.raw); raw.a1 = { unknown: ['f3', true] };
    const next = changeDeck(raw, { type: 'field', fleet: 'f3', ship: 's3', item: 'i4', field: 'rf', value: '8' });
    const expected = structuredClone(raw) as any; expected.f3.s3.items.i4.rf = '8';
    expect(next).toEqual(expected); expect(raw).not.toEqual(next);
    expect((next as any).f3.s3.items).not.toHaveProperty('ix');
  });
  it('swaps entire ship objects and preserves holes, adds and removes explicitly', () => {
    const moved = changeDeck(deck.raw, { type: 'swap', fleet: 'f3', ship: 's3', target: 's1' }) as any;
    expect(moved.f3.s1).toEqual((deck.raw as any).f3.s3); expect(moved.f3).not.toHaveProperty('s3');
    const added = changeDeck(moved, { type: 'addShip', fleet: 'f3', ship: 's7', id: 327 });
    expect((added as any).f3.s7).toEqual({ id: 327 });
    expect(changeDeck(added, { type: 'removeShip', fleet: 'f3', ship: 's7' })).toEqual(moved);
  });
  it('retains equipment extensions on replacement and handles explicit ix and omitted values', () => {
    const raw = structuredClone(deck.raw) as any; raw.f3.s3.items.i4.extension = { keep: true };
    const updated = changeDeck(raw, { type: 'field', fleet: 'f3', ship: 's3', item: 'i4', field: 'id', value: '210' }) as any;
    expect(updated.f3.s3.items.i4.extension).toEqual({ keep: true }); expect(updated.f3.s3.items.i4.rf).toBe('4');
    const ix = changeDeck(updated, { type: 'field', fleet: 'f3', ship: 's3', item: 'ix', field: 'id', value: '210' });
    expect((ix as any).f3.s3.items.i4).toEqual(updated.f3.s3.items.i4);
    expect((changeDeck(ix, { type: 'field', fleet: 'f3', ship: 's3', field: 'lv', value: '' }) as any).f3.s3).not.toHaveProperty('lv');
    expect((changeDeck(ix, { type: 'removeItem', fleet: 'f3', ship: 's3', item: 'ix' }) as any).f3.s3.items).not.toHaveProperty('ix');
  });
  it('rejects invalid positions and values without changing the source', () => {
    const snapshot = JSON.stringify(deck.raw);
    expect(() => changeDeck(deck.raw, { type: 'field', fleet: 'f3', ship: 's3', field: 'lv', value: '-2' })).toThrow();
    expect(() => changeDeck(deck.raw, { type: 'swap', fleet: 'f3', ship: 's3', target: '__proto__' })).toThrow();
    expect(JSON.stringify(deck.raw)).toBe(snapshot);
  });
});
describe('evidence-based classifications', () => {
  it('uses explicit periodic codes and leaves disagreements/single/seasonal unclassified', () => {
    expect(questPeriod({ code: 'Cy1' }, { code: 'Cy1' })).toBe('yearly');
    expect(questPeriod({ code: 'Bw1' }, { code: 'B1' })).toBe('unknown');
    expect(questPeriod({ code: 'B1' }, { code: 'B1' })).toBe('unknown');
    expect(questPeriod({ code: 'SB1' })).toBe('unknown');
  });
  it('requires matching descriptions and known flags for expedition classifications', () => {
    expect(expeditionClass({ api_damage_type: 1, api_reset_type: 1, api_details: '月一回実施可能・交戦遠征' })).toEqual({ combat: 'combat', cycle: 'monthly' });
    expect(expeditionClass({ api_damage_type: 1, api_reset_type: 1, api_details: '月一回実施可能遠征' }).combat).toBe('unknown');
    expect(expeditionClass({ api_damage_type: 9, api_reset_type: 9 }).combat).toBe('unknown');
  });
});

describe('unified memo',()=>{
 it('includes old URLs in search and edits exactly once without touching the source',async()=>{
 const {memoText,editableRecord}=await import('../../src/library');
 const record=newRecord({...input(),memo:'参考\nhttps://example.org/a',referenceUrls:['https://example.org/a','https://example.org/b'],labels:[customLabel('旧ラベル')]});
 expect(filterRecords([record],'example.org/b')).toEqual([record]);
 const draft=editableRecord(record);
 expect(draft.memo).toBe('参考\nhttps://example.org/a\nhttps://example.org/b');
 expect(draft.referenceUrls).toEqual([]);
 expect(record.referenceUrls).toHaveLength(2);
 expect(memoText(draft)).toBe(memoText(record));
 expect(updatedRecord(record,draft).labels).toEqual(record.labels);
 });
 it('retains the previous field if combining the two would exceed the storage limit',async()=>{
 const {editableRecord}=await import('../../src/library');
 const record=newRecord({...input(),memo:'あ'.repeat(20000),referenceUrls:['https://example.org/']});
 expect(editableRecord(record)).toEqual(record);
 });
});

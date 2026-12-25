import { exportSelected, isObject, parseDeck, type Deck, type FleetKey, type JsonObject } from './deck';
// Compatible with the existing v4-object DB constraint and backup format.
// Only this exact reserved shape denotes a memo; ordinary empty fleets stay fleets.
export function memoDeck(): JsonObject {
  return { version: 4, f1: {}, _fleetLibrary: { kind: 'memo', version: 1 } };
}
export function isMemoDeck(raw: JsonObject): boolean {
  return Object.keys(raw).length === 3 && raw.version === 4 && isObject(raw.f1) && !Object.keys(raw.f1).length
    && isObject(raw._fleetLibrary) && Object.keys(raw._fleetLibrary).length === 2
    && raw._fleetLibrary.kind === 'memo' && raw._fleetLibrary.version === 1;
}
export type LabelKind = 'map' | 'quest' | 'expedition' | 'custom';
export interface Label { kind: LabelKind; key: string; name: string }
export interface FleetRecord {
  id: string; name: string; deck: JsonObject; memo: string; referenceUrls: string[]; labels: Label[];
  createdAt: string; updatedAt: string; revision: number;
}
export interface FleetInput { name: string; deck: JsonObject; memo: string; referenceUrls: string[]; labels: Label[] }
export interface Write { record: FleetRecord; expectedRevision: number | null }
export interface FleetRepository {
  list(): Promise<FleetRecord[]>;
  putMany(writes: Write[]): Promise<FleetRecord[]>;
  remove(id: string, expectedRevision: number): Promise<void>;
}
export function customLabel(name: string): Label {
  const trimmed = name.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > 80) throw new Error('自由ラベルは1〜80文字で指定してください。');
  return { kind: 'custom', key: trimmed.toLocaleLowerCase('ja'), name: trimmed };
}
export function normalizeLabels(labels: Label[]): Label[] {
  if (labels.length > 100) throw new Error('ラベルは100件までです。');
  const unique = new Map<string, Label>();
  for (const label of labels) {
    if (!['map', 'quest', 'expedition', 'custom'].includes(label.kind) || !label.key || !label.name) throw new Error('ラベル形式が不正です。');
    const value = label.kind === 'custom' ? customLabel(label.name) : label;
    unique.set(`${value.kind}:${value.key}`, value);
  }
  return [...unique.values()];
}
export function validateInput(input: FleetInput): FleetInput {
  const name = input.name.trim();
  if (!name || name.length > 200) throw new Error('編成名は1〜200文字で指定してください。');
  if (input.memo.length > 20_000) throw new Error('メモは20,000文字までです。');
  if (input.referenceUrls.length > 20) throw new Error('参考URLは20件までです。');
  const urls = input.referenceUrls.filter(value => value.trim()).map(value => {
    const text = value.trim(); let url: URL;
    try { url = new URL(text); } catch { throw new Error('参考URLを確認してください。'); }
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('参考URLはhttp/httpsのみ利用できます。');
    return text;
  });
  return { ...input, name, deck: parseDeck(JSON.stringify(input.deck)).raw, referenceUrls: urls, labels: normalizeLabels(input.labels) };
}
export function validateRecord(value: unknown): FleetRecord {
  if (!value || typeof value !== 'object') throw new Error('保存データが破損しています。');
  const r = value as FleetRecord;
  if (typeof r.id !== 'string' || !r.id || !Number.isSafeInteger(r.revision) || r.revision < 1 || !Number.isFinite(Date.parse(r.createdAt)) || !Number.isFinite(Date.parse(r.updatedAt)) || typeof r.memo !== 'string' || !Array.isArray(r.labels) || !Array.isArray(r.referenceUrls)) throw new Error('保存データの形式に対応していません。');
  validateInput(r);
  return r; // Keep stored bytes/labels; validation must not silently rewrite existing records.
}
export function newRecord(input: FleetInput, now = new Date().toISOString()): FleetRecord {
  return { ...validateInput(input), id: crypto.randomUUID(), createdAt: now, updatedAt: now, revision: 1 };
}
export function updatedRecord(previous: FleetRecord, input: FleetInput): FleetRecord {
  return { ...previous, ...validateInput(input), updatedAt: new Date().toISOString(), revision: previous.revision + 1 };
}
export function sameLabel(a: Label, b: Label) { return a.kind === b.kind && a.key === b.key; }
export function memoText(record: Pick<FleetInput,'memo'|'referenceUrls'>) {
 const lines = new Set(record.memo.split(/\r?\n/));
 return [record.memo,...new Set(record.referenceUrls.filter(url=>!lines.has(url)))].filter(Boolean).join('\n');
}
export function editableRecord(record:FleetRecord){
 const memo=memoText(record);
 return memo.length<=20000 ? {...record,memo,referenceUrls:[]} : record;
}
export function filterRecords(records: FleetRecord[], search = '', label?: Label, unclassified = false): FleetRecord[] {
  const words = search.normalize('NFKC').toLocaleLowerCase('ja').trim().split(/\s+/).filter(Boolean);
  return records.filter(r => (!label || r.labels.some(l => sameLabel(l, label))) && (!unclassified || !r.labels.some(l=>l.kind!=='custom')) && words.every(w => `${r.name} ${memoText(r)} ${r.labels.map(l => l.name).join(' ')}`.normalize('NFKC').toLocaleLowerCase('ja').includes(w))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
}
export function importInputs(deck: Deck, selected: FleetKey[], mode: 'set' | 'individual', metadata: Omit<FleetInput, 'deck'>): FleetInput[] {
  const keys = [...new Set(selected)].sort() as FleetKey[];
  const groups = mode === 'individual' ? keys.map(k => [k]) : [keys];
  if (!keys.length) throw new Error('艦隊を選択してください。');
  return groups.map(group => validateInput({ ...metadata, name: mode === 'individual' ? `${metadata.name} 第${group[0].slice(1)}艦隊` : metadata.name, deck: JSON.parse(exportSelected(deck, group)) }));
}

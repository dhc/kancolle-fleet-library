import { newRecord, updatedRecord, validateRecord, type FleetRecord, type Write } from './library';
export const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
function portable(r: FleetRecord): FleetRecord {
  return { id: r.id, name: r.name, deck: r.deck, memo: r.memo, referenceUrls: r.referenceUrls, labels: r.labels.map(l => ({ kind: l.kind, key: l.key, name: l.name })), createdAt: r.createdAt, updatedAt: r.updatedAt, revision: r.revision };
}
export function createBackup(records: FleetRecord[]): string {
  if (records.length > 500) throw new Error('この版の一括バックアップは500件までです。部分的なバックアップは作成していません。');
  const text = JSON.stringify({ format: 'kancolle-fleet-library', version: 1, exportedAt: new Date().toISOString(), records: records.map(r => portable(validateRecord(r))) }, null, 2);
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('バックアップが32 MiBの上限を超えています。部分的なバックアップは作成していません。');
  return text;
}
export function parseBackup(text: string): FleetRecord[] {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('バックアップは32 MiB以下にしてください。');
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error('バックアップJSONを読み取れません。'); }
  if (parsed?.format !== 'kancolle-fleet-library' || parsed.version !== 1 || !Array.isArray(parsed.records) || parsed.records.length > 500) throw new Error('対応するライブラリバックアップ（最大500件）ではありません。');
  const records: FleetRecord[] = parsed.records.map((r: unknown) => portable(validateRecord(r)));
  if (new Set(records.map(r => r.id)).size !== records.length) throw new Error('バックアップ内にIDの重複があります。');
  return records;
}
export type RestoreMode = 'skip' | 'copy' | 'replace';
export function restorePlan(incoming: FleetRecord[], existing: FleetRecord[], mode: RestoreMode): Write[] {
  const byId = new Map(existing.map(r => [r.id, r]));
  return incoming.flatMap<Write>(source => {
    const r = portable(validateRecord(source)); const previous = byId.get(r.id);
    if (mode === 'copy') return [{ record: newRecord(r), expectedRevision: null }];
    if (previous && mode === 'skip') return [];
    if (previous) return [{ record: updatedRecord(previous, r), expectedRevision: previous.revision }];
    return [{ record: { ...r, revision: 1 }, expectedRevision: null }];
  });
}

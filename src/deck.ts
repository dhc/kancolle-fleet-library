export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };
export type FleetKey = 'f1' | 'f2' | 'f3' | 'f4';
export const MAX_BYTES = 1_048_576;
export const fleetKeys: FleetKey[] = ['f1', 'f2', 'f3', 'f4'];
export interface ItemView { position: string; id?: number; improvement: number; proficiency?: number }
export interface ShipView { position: string; id?: number; level?: number; luck?: number; hp?: number; asw?: number; items: ItemView[] }
export interface FleetView { key: FleetKey; ships: ShipView[] }
export interface Deck { raw: JsonObject; fleets: FleetView[]; warnings: string[] }
export class DeckError extends Error {}
export const isObject = (value: unknown): value is JsonObject => value !== null && typeof value === 'object' && !Array.isArray(value);
export function integer(value: Json | undefined): number | undefined {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) return undefined;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : undefined;
}
const sorted = (o: JsonObject, pattern: RegExp) => Object.keys(o).filter(k => pattern.test(k)).sort((a, b) => a === 'ix' ? 1 : b === 'ix' ? -1 : Number(a.slice(1)) - Number(b.slice(1)));
function object(value: Json, path: string): JsonObject {
  if (!isObject(value)) throw new DeckError(`${path} はオブジェクトで指定してください。`);
  return value;
}
function field(o: JsonObject, key: string, path: string) {
  if (o[key] !== undefined && integer(o[key]) === undefined) throw new DeckError(`${path}.${key} は0以上の整数または数字の文字列で指定してください。`);
  return integer(o[key]);
}
export function parseDeck(text: string): Deck {
  if (new TextEncoder().encode(text).length > MAX_BYTES) throw new DeckError('入力は1 MiB以下にしてください。');
  let value: Json;
  try { value = JSON.parse(text); } catch { throw new DeckError('JSONを読み取れません。構文を確認してください。'); }
  const raw = object(value, 'JSON');
  // Bound all structures, including opaque future metadata, before traversing known fields.
  const stack: { value: Json; depth: number }[] = [{ value: raw, depth: 0 }];
  let nodes = 0;
  while (stack.length) {
    const { value, depth } = stack.pop()!;
    if (++nodes > 50_000 || depth > 32) throw new DeckError('JSONの階層または項目数が上限を超えています。');
    if (typeof value === 'number' && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) throw new DeckError('正確に保持できない数値が含まれています。');
    if (value !== null && typeof value === 'object') for (const child of Object.values(value)) stack.push({ value: child, depth: depth + 1 });
  }
  if (raw.version !== 4) throw new DeckError('対応形式はデッキビルダー v4（version: 4）です。');
  field(raw, 'hqlv', 'JSON');
  const warnings: string[] = [];
  if (Object.keys(raw).some(k => !['version', 'hqlv', ...fleetKeys].includes(k))) warnings.push('基地航空隊・連合情報・未知の項目は表示対象外です。原本出力でそのまま保持します。');
  const fleets: FleetView[] = [];
  for (const key of fleetKeys) {
    if (raw[key] === undefined) continue;
    const f = object(raw[key], key);
    const positions = sorted(f, /^s[1-9]\d*$/);
    if (positions.length > 24 || positions.some(k => Number(k.slice(1)) > 24)) throw new DeckError(`${key}: 艦位置はs1〜s24、最大24枠までです。`);
    const ships = positions.map(position => {
      const path = `${key}.${position}`;
      const s = object(f[position], path);
      const id = field(s, 'id', path);
      if (id === undefined && Object.keys(s).length) throw new DeckError(`${path}.id がありません。`);
      const items = s.items === undefined ? {} : object(s.items, `${path}.items`);
      const keys = sorted(items, /^(i[1-9]\d*|ix)$/);
      if (keys.length > 25 || keys.some(k => k !== 'ix' && Number(k.slice(1)) > 24)) throw new DeckError(`${path}: 装備位置はi1〜i24とixまでです。`);
      return {
        position, id, level: field(s, 'lv', path), luck: field(s, 'luck', path), hp: field(s, 'hp', path), asw: field(s, 'asw', path),
        items: keys.map(position => {
          const itemPath = `${path}.items.${position}`;
          const item = object(items[position], itemPath);
          const id = field(item, 'id', itemPath);
          if (id === undefined && Object.keys(item).length) throw new DeckError(`${itemPath}.id がありません。`);
          return { position, id, improvement: field(item, 'rf', itemPath) ?? 0, proficiency: field(item, 'mas', itemPath) };
        }),
      };
    });
    fleets.push({ key, ships });
  }
  if (!fleets.length) throw new DeckError('f1〜f4の艦隊データがありません。');
  return { raw, fleets, warnings };
}
// Semantic JSON round-trip: all fields/types/positions survive; formatting is normalized.
export function exportOriginal(deck: Deck): string { return JSON.stringify(deck.raw, null, 2); }
export function exportSelected(deck: Deck, selected: FleetKey[]): string {
  if (!selected.length || selected.some(k => !deck.fleets.some(f => f.key === k))) throw new DeckError('取り込み済みの艦隊を1つ以上選んでください。');
  const raw = structuredClone(deck.raw);
  for (const key of fleetKeys) if (!selected.includes(key)) delete raw[key];
  // Metadata cannot safely be associated with a subset without additional format research.
  if (selected.length !== deck.fleets.length && Object.keys(raw).some(k => !['version', 'hqlv', ...fleetKeys].includes(k))) throw new DeckError('関連が不明なメタデータがあります。部分出力はできません。全艦隊を選択するか原本を出力してください。');
  return JSON.stringify(raw, null, 2);
}

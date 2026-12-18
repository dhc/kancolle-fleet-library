import { exportSelected, isObject, parseDeck, type FleetKey, type Json, type JsonObject } from './deck';
export function removeFleet(raw: JsonObject, key: FleetKey): JsonObject {
  const deck = parseDeck(JSON.stringify(raw));
  if (!deck.fleets.some(f => f.key === key)) throw new Error('艦隊がありません。');
  const remaining = deck.fleets.filter(f => f.key !== key).map(f => f.key);
  if (!remaining.length) throw new Error('少なくとも1艦隊を残してください。');
  return JSON.parse(exportSelected(deck, remaining)) as JsonObject;
}
export type DeckChange =
  | { type: 'field'; fleet: FleetKey; ship: string; item?: string; field: 'id' | 'lv' | 'luck' | 'rf' | 'mas'; value: string }
  | { type: 'addShip'; fleet: FleetKey; ship: string; id: number }
  | { type: 'removeShip'; fleet: FleetKey; ship: string }
  | { type: 'swap'; fleet: FleetKey; ship: string; target: string }
  | { type: 'removeItem'; fleet: FleetKey; ship: string; item: string };
export function changeDeck(raw: JsonObject, change: DeckChange): JsonObject {
  if (!/^s([1-9]|1\d|2[0-4])$/.test(change.ship)) throw new Error('艦位置が不正です。');
  const next = structuredClone(raw);
  const fleet = next[change.fleet]; if (!isObject(fleet)) throw new Error('艦隊がありません。');
  if (change.type === 'addShip') {
    if (fleet[change.ship] !== undefined) throw new Error('指定位置は使用中です。');
    fleet[change.ship] = { id: change.id };
  } else if (change.type === 'removeShip') delete fleet[change.ship];
  else if (change.type === 'swap') {
    if (!/^s([1-9]|1\d|2[0-4])$/.test(change.target)) throw new Error('移動先が不正です。');
    const a = fleet[change.ship]; const b = fleet[change.target];
    if (b === undefined) delete fleet[change.ship]; else fleet[change.ship] = b;
    if (a === undefined) delete fleet[change.target]; else fleet[change.target] = a;
  } else {
    const ship = fleet[change.ship]; if (!isObject(ship)) throw new Error('艦娘がありません。');
    let target = ship;
    if (change.item) {
      if (!/^(i([1-9]|1\d|2[0-4])|ix)$/.test(change.item)) throw new Error('装備位置が不正です。');
      if (ship.items === undefined) ship.items = {};
      if (!isObject(ship.items)) throw new Error('装備データが不正です。');
      if (change.type === 'removeItem') { delete ship.items[change.item]; return parseDeck(JSON.stringify(next)).raw; }
      if (ship.items[change.item] === undefined) {
        if (change.field !== 'id' || !change.value) throw new Error('先に装備を指定してください。');
        ship.items[change.item] = {};
      }
      if (!isObject(ship.items[change.item])) throw new Error('装備データが不正です。');
      target = ship.items[change.item] as JsonObject;
    }
    if (change.type === 'field') {
      if (change.value === '') {
        if (change.field === 'id') throw new Error('IDの解除は削除ボタンで行ってください。');
        delete target[change.field];
      } else {
        if (!/^\d+$/.test(change.value) || !Number.isSafeInteger(Number(change.value))) throw new Error('0以上の整数を指定してください。');
        // Preserve the existing representation when editing; untouched fields are never rebuilt.
        target[change.field] = (typeof target[change.field] === 'string' ? change.value : Number(change.value)) as Json;
      }
    }
  }
  return parseDeck(JSON.stringify(next)).raw;
}

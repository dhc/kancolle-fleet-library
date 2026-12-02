import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MAX_BYTES, exportOriginal, exportSelected, parseDeck } from '../../src/deck';
import { findShip, itemName, shipName } from '../../src/master';

const fixture = (name: string) => readFileSync(`tests/fixtures/deckbuilder/${name}-v4.json`, 'utf8');
describe('deckbuilder v4', () => {
  for (const source of ['logbook', 'kcanotify']) {
    it(`${source}: retains all fields and types on round-trip`, () => {
      const input = fixture(source); const deck = parseDeck(input);
      expect(JSON.parse(exportOriginal(deck))).toEqual(JSON.parse(input));
      expect(JSON.parse(exportSelected(deck, ['f1', 'f2', 'f3', 'f4']))).toEqual(JSON.parse(input));
      expect(deck.fleets).toHaveLength(4);
      expect(deck.fleets[2].ships[0].position).toBe('s3');
    });
  }
  it('keeps string rf/mas and i4 distinct from ix', () => {
    const deck = parseDeck(fixture('logbook'));
    const item = deck.fleets[2].ships[0].items[2];
    expect(item).toMatchObject({ position: 'i4', improvement: 4, proficiency: 0 });
    expect(JSON.parse(exportOriginal(deck)).f3.s3.items.i4.rf).toBe('4');
    expect(deck.fleets[0].ships[1].items.map(i => i.position)).toEqual(['i1', 'i3']);
  });
  it('uses display defaults without writing them into raw data', () => {
    const deck = parseDeck(fixture('kcanotify'));
    expect(deck.fleets[0].ships[0].items[0]).toMatchObject({ improvement: 0, proficiency: undefined });
    expect(JSON.parse(exportOriginal(deck)).f1.s1.items.i1).toEqual({ id: 213 });
    expect(deck.fleets[0].ships[0]).toMatchObject({ hp: 28, asw: 0 });
    expect(parseDeck(fixture('logbook')).raw).not.toHaveProperty('hqlv');
  });
  it('selects without renumbering or mutating original', () => {
    const deck = parseDeck(fixture('logbook'));
    expect(Object.keys(JSON.parse(exportSelected(deck, ['f3'])))).toEqual(['version', 'f3']);
    expect(deck.raw).toHaveProperty('f1');
    expect(() => exportSelected(deck, [])).toThrow();
    expect(() => exportSelected(parseDeck('{"version":4,"f1":{}}'), ['f2'])).toThrow();
  });
  it('preserves future slots, empty entries, unknown objects and prototype-like keys', () => {
    const input = '{"version":4,"f1":{"s7":{"id":"99999","items":{"i5":{"id":0},"ix":{},"custom":{"a":1}},"future":[null,true]}},"f4":{},"a1":{"items":{}},"__proto__":{"x":1}}';
    const deck = parseDeck(input);
    expect(JSON.parse(exportOriginal(deck))).toEqual(JSON.parse(input));
    expect(deck.fleets[0].ships[0].position).toBe('s7');
    expect(() => exportSelected(deck, ['f1'])).toThrow('メタデータ');
    expect(JSON.parse(exportSelected(deck, ['f1', 'f4']))).toEqual(JSON.parse(input));
    expect({}).not.toHaveProperty('x');
    expect(deck.warnings).toHaveLength(1);
  });
  it('does not interpret opaque unknown fields', () => {
    const input = { version: 4, f1: { s1: { id: 1, lv: '99', items: { i1: { id: '1', ac: '2' } }, extra: 'text' } }, future: { fleet: 'f2' } };
    expect(JSON.parse(exportOriginal(parseDeck(JSON.stringify(input))))).toEqual(input);
  });
  for (const input of ['', '{', 'null', '[]', '{}', '{"version":3,"f1":{}}', '{"version":"4","f1":{}}', '{"version":4}', '{"version":4,"f1":[]}', '{"version":4,"f1":{"s1":null}}', '{"version":4,"f1":{"s1":{"lv":99}}}', '{"version":4,"f1":{"s1":{"id":1,"items":[]}}}', '{"version":4,"f1":{"s1":{"id":1,"items":{"i1":{"id":1,"rf":"bad"}}}}}', '{"version":4,"hqlv":-1,"f1":{}}', '{"version":4,"f1":{"s25":{}}}', '{"version":4,"f1":{"s1":{"id":1,"items":{"i25":{}}}}}', '{"version":4,"f1":{},"x":1e999}', '{"version":4,"f1":{},"x":9007199254740993}']) {
    it(`rejects invalid/unsupported structure: ${input.slice(0, 65)}`, () => expect(() => parseDeck(input)).toThrow());
  }
  it('bounds bytes, depth and total nodes including metadata', () => {
    expect(() => parseDeck('あ'.repeat(MAX_BYTES / 3 + 1))).toThrow('1 MiB');
    expect(() => parseDeck('{"version":4,"f1":{},"x":' + '['.repeat(34) + '0' + ']'.repeat(34) + '}')).toThrow('階層');
    expect(() => parseDeck(JSON.stringify({ version: 4, f1: {}, x: Array(50_001).fill(0) }))).toThrow('項目数');
  });
});
describe('master resolution', () => {
  it('resolves fixture IDs and ordinary slot count', () => {
    expect(shipName(327)).toBe('朝雲改');
    expect(findShip(327)?.slots).toBe(3);
    expect(itemName(75)).not.toContain('不明');
    for (const source of ['logbook', 'kcanotify']) for (const f of parseDeck(fixture(source)).fleets) for (const s of f.ships) {
      expect(shipName(s.id)).not.toContain('不明');
      for (const item of s.items) expect(itemName(item.id)).not.toContain('不明');
    }
  });
  it('displays unknown IDs and empty slots', () => {
    expect(shipName(99999)).toContain('99999'); expect(itemName(99999)).toContain('99999');
    expect(shipName(0)).toBe('空き枠'); expect(itemName(undefined)).toBe('空き枠');
  });
});

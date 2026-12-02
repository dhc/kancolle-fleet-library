import { describe, expect, it } from 'vitest';
// @ts-expect-error Build-time Node script deliberately has no browser/TS dependency.
import { extractMaster } from '../../scripts/update-master.mjs';
import { master } from '../../src/master';
describe('master generation', () => {
  it('retains stable IDs and raw expedition classification', () => {
    expect(master.expeditions.find(x => x.displayId === 'D2')).toMatchObject({ id: 132, areaId: 4, resetType: 1, damageType: 1 });
    expect(master.expeditions.find(x => x.displayId === 'D3')).toMatchObject({ damageType: 2 });
    expect(master.maps.find(x => x.id === 11)).toMatchObject({ areaId: 1, number: 1 });
    expect(master.quests.find(x => x.id === '201')).toMatchObject({ code: 'Bd1', period: 'daily' });
    expect(master.quests.some(x => x.id === 'eof')).toBe(false);
    expect(new Set(master.quests.map(x => x.id)).size).toBe(master.quests.length);
  });
  it('fails clearly for a changed or empty upstream schema', () => {
    expect(() => extractMaster({}, [{}, {}])).toThrow('api_mst_ship');
  });
  it('extracts minimal fields with deterministic sorting and quest fallback', () => {
    const raw = { api_mst_ship: [{ api_id: 327, api_name: '朝雲改', api_stype: 2, api_slot_num: 3 }], api_mst_slotitem: [{ api_id: 1, api_name: '装備' }], api_mst_stype: [{ api_id: 2, api_name: '駆逐艦' }], api_mst_maparea: [{ api_id: 1, api_name: '方面' }], api_mst_mapinfo: [{ api_id: 11, api_name: '海域', api_maparea_id: 1, api_no: 1 }], api_mst_mission: [{ api_id: 132, api_name: '遠征', api_disp_no: 'D2', api_maparea_id: 4, api_damage_type: 1, api_reset_type: 1 }] };
    const quests = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [String(i + 1), { code: `A${i}`, name: '任務', desc: '不要' }]));
    const fallback = { ...quests, '999': { code: 'X', name: '補完' }, eof: {} };
    const a = extractMaster(raw, [quests, fallback]);
    expect(a.quests.find((x: { id: string }) => x.id === '999')).toMatchObject({ source: 'kc3', period: 'unknown' });
    expect(a.ships[0]).toEqual({ id: 327, name: '朝雲改', typeId: 2, slots: 3 });
    expect(a.quests[0]).not.toHaveProperty('desc');
    expect(extractMaster(raw, [quests, fallback])).toEqual(a);
    expect(() => extractMaster({ ...raw, api_mst_ship: [...raw.api_mst_ship, ...raw.api_mst_ship] }, [quests, fallback])).toThrow('duplicate');
  });
});

import { master } from './master';
import type { Label, LabelKind } from './library';
export const periodNames: Record<string, string> = { daily: 'デイリー', weekly: 'ウィークリー', monthly: 'マンスリー', quarterly: 'クォータリー', yearly: 'イヤーリー', unknown: '未確認（単発・季節等を含む）' };
export const combatNames: Record<string, string> = { combat: '交戦型', normal: '通常', unknown: '未確認' };
export interface Purpose extends Label { areaId?: number; period?: string; combat?: string; cycle?: string; code?: string }
export const purposes: Record<Exclude<LabelKind, 'custom'>, Purpose[]> = {
  map: master.maps.map(m => ({ kind: 'map', key: String(m.id), name: `${m.areaId}-${m.number} ${m.name}`, areaId: m.areaId })),
  quest: master.quests.map(q => ({ kind: 'quest', key: q.id, name: `${q.code} ${q.name}`, period: q.period, code: q.code })),
  expedition: master.expeditions.map(e => ({ kind: 'expedition', key: String(e.id), name: `${e.displayId} ${e.name}`, areaId: e.areaId, combat: e.combat, cycle: e.cycle })),
};
export function labelName(label: Label) {
  return label.kind === 'custom' ? label.name : purposes[label.kind].find(p => p.key === label.key)?.name ?? `${label.name}（マスター未登録 ID:${label.key}）`;
}

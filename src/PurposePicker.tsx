import { useState } from 'react';
import { master } from './master';
import { purposes, periodNames, combatNames } from './purposes';
import { sameLabel, type FleetRecord, type Label, type LabelKind } from './library';

export function PurposePicker({ kind, onSelect, records = [], selected }: { kind: Exclude<LabelKind, 'custom'>; onSelect: (label: Label) => void; records?: FleetRecord[]; selected?: Label }) {
  const [area, setArea] = useState(''); const [search, setSearch] = useState('');
  const [period, setPeriod] = useState(''); const [combat, setCombat] = useState(''); const [monthly, setMonthly] = useState(false); const [limit, setLimit] = useState(40);
  const rows = purposes[kind].filter(p => (!area || String(p.areaId) === area) && (!period || p.period === period) && (!combat || p.combat === combat) && (!monthly || p.cycle === 'monthly') && `${p.name} ${p.key}`.normalize('NFKC').toLocaleLowerCase('ja').includes(search.normalize('NFKC').toLocaleLowerCase('ja')));
  return <div className="purpose-picker">
    <div className="filters">
      {kind !== 'quest' && <label>方面<select aria-label="方面" value={area} onChange={e => { setArea(e.target.value); setLimit(40); }}><option value="">すべての方面</option>{master.areas.filter(a => purposes[kind].some(p => p.areaId === a.id)).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
      {kind === 'quest' && <label>任務周期<select aria-label="任務周期" value={period} onChange={e => { setPeriod(e.target.value); setLimit(40); }}><option value="">すべての周期</option>{Object.entries(periodNames).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>}
      {kind === 'expedition' && <><label>遠征区分<select aria-label="遠征区分" value={combat} onChange={e => setCombat(e.target.value)}><option value="">すべての区分</option>{Object.entries(combatNames).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><label className="check"><input type="checkbox" checked={monthly} onChange={e => setMonthly(e.target.checked)} />月次のみ</label></>}
      <label className="grow">{kind === 'quest' ? '任務名・ID・コード検索' : '番号・名前検索'}<input aria-label="目的検索" value={search} onChange={e => { setSearch(e.target.value); setLimit(40); }} placeholder={kind === 'map' ? '例: 1-1' : kind === 'quest' ? '例: あ号 / 214 / Bw1' : '例: D2 / 西方'} /></label>
    </div>
    {kind === 'quest' && <p className="muted">周期は上流コードで確認できた範囲です。単発・季節・コード不一致は未確認として表示します。</p>}
    <div className="purpose-grid">{rows.slice(0, limit).map(p => {
      const count = records.filter(r => r.labels.some(l => sameLabel(l, p))).length;
      return <button className={`purpose secondary ${selected && sameLabel(selected, p) ? 'selected' : ''}`} key={p.key} onClick={() => onSelect({ kind: p.kind, key: p.key, name: p.name })}><span>{p.name}</span><small>{kind === 'quest' ? `${periodNames[p.period!]} · ID ${p.key}` : kind === 'expedition' ? `${combatNames[p.combat!]} · ${p.cycle === 'monthly' ? '月次' : p.cycle === 'regular' ? '通常周期' : '周期未確認'}` : '海域'} · {count}件</small></button>;
    })}</div>
    {!rows.length && <p>一致する目的がありません。</p>}
    {rows.length > limit && <button className="secondary" onClick={() => setLimit(limit + 40)}>さらに表示（残り{rows.length - limit}件）</button>}
  </div>;
}

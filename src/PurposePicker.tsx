import { useState } from 'react';
import { master } from './master';
import { purposes, periodNames, combatNames } from './purposes';
import { sameLabel, type FleetRecord, type Label, type LabelKind } from './library';

export function PurposePicker({
  kind,
  onSelect,
  records = [],
  checked,
  selected,
}: {
  kind: Exclude<LabelKind, 'custom'>;
  onSelect: (label: Label) => void;
  records?: FleetRecord[];
  checked?: Label[];
  selected?: Label;
}) {
  const [area, setArea] = useState('');
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('');
  const [combat, setCombat] = useState('');
  const [monthly, setMonthly] = useState(false);
  const [limit, setLimit] = useState(40);
  const [onlySaved, setOnlySaved] = useState(false);
  const counts = new Map<string, number>();
  for (const r of records)
    for (const l of r.labels) if (l.kind === kind) counts.set(l.key, (counts.get(l.key) ?? 0) + 1);
  const rows = purposes[kind].filter(
    (p) =>
      (!onlySaved || counts.has(p.key)) &&
      (!area || String(p.areaId) === area) &&
      (!period || p.period === period) &&
      (!combat || p.combat === combat) &&
      (!monthly || p.cycle === 'monthly') &&
      `${p.name} ${p.key}`
        .normalize('NFKC')
        .toLocaleLowerCase('ja')
        .includes(search.normalize('NFKC').toLocaleLowerCase('ja')),
  );
  return (
    <div className="purpose-picker">
      <div className="filters">
        {kind !== 'quest' && (
          <label>
            方面
            <select
              aria-label="方面"
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setLimit(40);
              }}
            >
              <option value="">すべての方面</option>
              {master.areas
                .filter((a) => purposes[kind].some((p) => p.areaId === a.id))
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {kind === 'quest' && (
          <label>
            任務周期
            <select
              aria-label="任務周期"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setLimit(40);
              }}
            >
              <option value="">すべての周期</option>
              {Object.entries(periodNames).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === 'expedition' && (
          <>
            <label>
              遠征区分
              <select aria-label="遠征区分" value={combat} onChange={(e) => setCombat(e.target.value)}>
                <option value="">すべての区分</option>
                {Object.entries(combatNames).map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} />
              月次のみ
            </label>
          </>
        )}
        <label className="grow">
          {kind === 'quest' ? '任務名・ID・コード検索' : '番号・名前検索'}
          <input
            aria-label="目的検索"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(40);
            }}
            placeholder={kind === 'map' ? '例: 1-1' : kind === 'quest' ? '例: あ号 / 214 / Bw1' : '例: D2 / 西方'}
          />
        </label>
      </div>
      {!checked && (
        <label className="check">
          <input type="checkbox" checked={onlySaved} onChange={(e) => setOnlySaved(e.target.checked)} />
          登録ありのみ
        </label>
      )}
      {kind === 'quest' && (
        <p className="muted">
          周期は上流コードで確認できた範囲です。単発・季節・コード不一致は未確認として表示します。
        </p>
      )}
      {kind === 'map' && !search ? (
        <div className="areas">
          {master.areas.map((a) => {
            const maps = rows.filter((p) => p.areaId === a.id);
            return (
              maps.length > 0 && (
                <section key={a.id}>
                  <h3>{a.name}</h3>
                  {maps.map((p) => {
                    const active = checked?.some((l) => sameLabel(l, p)) ?? !!(selected && sameLabel(selected, p));
                    return (
                      <button
                        key={p.key}
                        title={p.name}
                        aria-label={p.name}
                        aria-pressed={active}
                        className="secondary"
                        onClick={() => onSelect({ kind, key: p.key, name: p.name })}
                      >
                        {p.name.split(' ')[0]}
                        {!checked && counts.has(p.key) && <small>{counts.get(p.key)}</small>}
                      </button>
                    );
                  })}
                </section>
              )
            );
          })}
        </div>
      ) : (
        <div className="purpose-grid">
          {rows.slice(0, limit).map((p) => {
            const count = counts.get(p.key) ?? 0;
            const active = checked?.some((l) => sameLabel(l, p)) ?? !!(selected && sameLabel(selected, p));
            return (
              <button
                aria-pressed={active}
                className={`purpose secondary ${active ? 'selected' : ''}`}
                key={p.key}
                onClick={() => onSelect({ kind: p.kind, key: p.key, name: p.name })}
              >
                <span>
                  {checked && (active ? '✓ ' : '○ ')}
                  {p.name}
                </span>
                <small>
                  {kind === 'quest'
                    ? `${periodNames[p.period!]} · ID ${p.key}`
                    : kind === 'expedition'
                      ? `${combatNames[p.combat!]} · ${p.cycle === 'monthly' ? '月次' : p.cycle === 'regular' ? '通常周期' : '周期未確認'}`
                      : '海域'}{' '}
                  {!checked && ' · ' + count + '件'}
                </small>
              </button>
            );
          })}
        </div>
      )}
      {!rows.length && <p>一致する目的がありません。</p>}
      {(kind !== 'map' || !!search) && rows.length > limit && (
        <button className="secondary" onClick={() => setLimit(limit + 40)}>
          さらに表示（残り{rows.length - limit}件）
        </button>
      )}
    </div>
  );
}

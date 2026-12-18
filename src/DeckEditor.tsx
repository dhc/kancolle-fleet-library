import { useState } from 'react';
import { isObject, parseDeck, type JsonObject, type FleetKey } from './deck';
import { changeDeck, removeFleet, type DeckChange } from './deck-editor';
import { findShip, master, shipName, itemName } from './master';
function EditField({ label, value, onEdit, list }: { label: string; value: unknown; onEdit: (text: string) => void; list?: string }) {
  return <label>{label}<input key={String(value)} aria-label={label} inputMode="numeric" list={list} defaultValue={value === undefined ? '' : String(value)} onBlur={e => onEdit(e.target.value)} /></label>;
}
export function DeckEditor({ raw, onChange, onError }: { raw: JsonObject; onChange: (raw: JsonObject) => void; onError: (error: string) => void }) {
  const [addId, setAddId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const deck = parseDeck(JSON.stringify(raw));
  const hasExternalMetadata = Object.keys(raw).some(key => !['version', 'hqlv', 'f1', 'f2', 'f3', 'f4'].includes(key));
  function apply(change: DeckChange) {
    const key = `${change.fleet}.${change.ship}.${'item' in change ? change.item : ''}.${change.type === 'field' ? change.field : change.type}`;
    try {
      const next = changeDeck(raw, change);
      const nextErrors = { ...errors }; delete nextErrors[key]; setErrors(nextErrors);
      onError(Object.values(nextErrors).join(' ')); onChange(next);
    } catch (e) { const message = (e as Error).message; const next = { ...errors, [key]: message }; setErrors(next); onError(Object.values(next).join(' ')); }
  }
  return <details className="editor"><summary>艦娘・装備を軽微に編集</summary>
    <p className="notice">入力欄を離れると下書きに反映します。ID差し替えでも他の値は保持します。艦や装備の削除はその位置の未知情報も削除します。並べ替えは位置を交換し、外部メタデータ内の参照は変更しません。保存前にプレビューで確認してください。</p>
    <datalist id="ship-master">{master.ships.filter(s => s.id < 1500).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</datalist>
    <datalist id="item-master">{master.equipment.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</datalist>
    {hasExternalMetadata && <p className="notice">関連が不明な艦隊外メタデータがあるため、艦隊単位の削除はできません。</p>}
    {deck.fleets.map(f => <section key={f.key}><div className="section-heading"><h3>第{f.key.slice(1)}艦隊の編集</h3><button className="secondary danger" disabled={deck.fleets.length === 1 || hasExternalMetadata} onClick={() => {
      if (!confirm(`第${f.key.slice(1)}艦隊の艦娘・装備・艦隊内の未知項目を削除しますか？「変更を保存」するまで確定しません。`)) return;
      try {
        const next = removeFleet(raw, f.key);
        const nextErrors = Object.fromEntries(Object.entries(errors).filter(([key]) => !key.startsWith(`${f.key}.`)));
        setErrors(nextErrors); onError(Object.values(nextErrors).join(' ')); onChange(next);
      } catch (e) { onError((e as Error).message); }
    }}>{`第${f.key.slice(1)}艦隊を削除`}</button></div>{deck.fleets.length === 1 && <p className="muted">少なくとも1艦隊を残してください。</p>}{f.ships.map(s => {
      const path = `${f.key}.${s.position}`;
      const fleetRaw = raw[f.key] as JsonObject; const shipRaw = fleetRaw[s.position] as JsonObject;
      const itemRaw = isObject(shipRaw.items) ? shipRaw.items : {};
      const slots = new Set([...Array.from({ length: findShip(s.id)?.slots ?? 0 }, (_, i) => `i${i + 1}`), ...s.items.map(i => i.position), 'ix']);
      return <details className="edit-ship" key={path}><summary>{s.position} {shipName(s.id)}</summary>
        <div className="filters">{(['id', 'lv', 'luck'] as const).map(field => <EditField key={`${path}.${field}`} label={`${path} ${field === 'id' ? '艦ID' : field === 'lv' ? 'Lv' : '運'}`} list={field === 'id' ? 'ship-master' : undefined} value={shipRaw[field]} onEdit={value => apply({ type: 'field', fleet: f.key, ship: s.position, field, value })} />)}</div>
        <div className="actions"><label>交換・移動先<select aria-label={`${path} 交換・移動先`} defaultValue="" onChange={e => { if (e.target.value) apply({ type: 'swap', fleet: f.key, ship: s.position, target: e.target.value }); e.target.value = ''; }}><option value="">艦位置を選択</option>{Array.from({ length: 24 }, (_, i) => `s${i + 1}`).filter(p => p !== s.position).map(p => <option value={p} key={p}>{p}</option>)}</select></label><button className="secondary danger" onClick={() => { if (confirm(`${path}の艦娘と装備・未知項目を削除しますか？`)) apply({ type: 'removeShip', fleet: f.key, ship: s.position }); }}>この艦娘を削除</button></div>
        {[...slots].map(position => {
          const item = isObject(itemRaw[position]) ? itemRaw[position] as JsonObject : {};
          return <fieldset className="edit-item" key={`${path}.${position}`}><legend>{position === 'ix' ? 'ix 補強増設' : position} · {itemName(typeof item.id === 'string' || typeof item.id === 'number' ? Number(item.id) : undefined)}</legend><div className="filters">{(['id', 'rf', 'mas'] as const).map(field => <EditField key={`${path}.${position}.${field}`} label={`${path}.${position} ${field === 'id' ? '装備ID' : field === 'rf' ? '改修' : '熟練'}`} value={item[field]} list={field === 'id' ? 'item-master' : undefined} onEdit={value => {
            if (value === '' && item[field] === undefined) return;
            apply({ type: 'field', fleet: f.key, ship: s.position, item: position, field, value });
          }} />)}</div>{itemRaw[position] !== undefined && <button className="secondary" onClick={() => { if (confirm(`${path}.${position}の装備と未知項目を削除しますか？`)) apply({ type: 'removeItem', fleet: f.key, ship: s.position, item: position }); }}>この装備を削除</button>}</fieldset>;
        })}
      </details>;
    })}<div className="filters"><label>追加する艦ID<input aria-label={`${f.key} 追加する艦ID`} list="ship-master" inputMode="numeric" value={addId} onChange={e => setAddId(e.target.value)} /></label><button className="secondary" onClick={() => {
      const used = f.ships.map(s => s.position); const position = Array.from({ length: 24 }, (_, i) => `s${i + 1}`).find(p => !used.includes(p));
      if (!position || !/^\d+$/.test(addId) || Number(addId) <= 0) { onError('空き位置と有効な艦IDを確認してください。'); return; }
      apply({ type: 'addShip', fleet: f.key as FleetKey, ship: position, id: Number(addId) }); setAddId('');
    }}>空き位置に艦娘を追加</button></div></section>)}
  </details>;
}

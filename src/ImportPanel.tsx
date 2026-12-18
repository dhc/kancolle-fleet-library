import { useRef, useState, type ReactNode } from 'react';
import { MAX_BYTES, exportOriginal, exportSelected, parseDeck, type Deck, type FleetKey, type ShipView } from './deck';
import { findShip, itemName, shipName } from './master';

function Ship({ ship }: { ship: ShipView }) {
  const known = findShip(ship.id);
  const count = Math.max(known?.slots ?? 0, ...ship.items.filter(i => i.position !== 'ix').map(i => Number(i.position.slice(1))));
  const positions = Array.from({ length: count }, (_, i) => `i${i + 1}`);
  if (ship.items.some(i => i.position === 'ix')) positions.push('ix');
  const ambiguous = ship.items.some(i => i.position !== 'ix' && (!known || Number(i.position.slice(1)) > known.slots));
  return <article className="ship">
    <div className="ship-heading"><span className="position">{ship.position}</span><h3>{shipName(ship.id)}</h3><span>Lv {ship.level ?? '未指定'}</span></div>
    <p className="stats">艦ID {ship.id ?? '未指定'} · 運 {ship.luck ?? '未指定'} · HP {ship.hp ?? '未指定'} · 対潜 {ship.asw ?? '未指定'}</p>
    {ambiguous && <p className="notice">通常枠外または枠数不明の装備があります。補強増設とは断定せず、元の位置を保持します。</p>}
    {positions.length ? <ol className="items">{positions.map(position => {
      const item = ship.items.find(i => i.position === position);
      return <li key={position}><span className="slot">{position === 'ix' ? 'ix 増設' : position}</span><span>{item ? itemName(item.id) : '未指定'}</span>{item && !!item.id && <small>★{item.improvement} / 熟練 {item.proficiency ?? '未指定'}<br />装備ID {item.id}</small>}</li>;
    })}</ol> : <p className="muted">装備の指定はありません。</p>}
  </article>;
}
export function DeckPreview({ deck }: { deck: Deck }) {
  return <>{deck.warnings.map(w => <p className="notice" key={w}>{w}</p>)}{deck.fleets.map(f => <section className="fleet" key={f.key} aria-label={`第${f.key.slice(1)}艦隊`}><h3 className="fleet-title">第{f.key.slice(1)}艦隊 <small>{f.key}</small></h3><div className="ships">{Array.from({ length: Math.max(0, ...f.ships.map(s => Number(s.position.slice(1)))) }, (_, i) => {
    const position = `s${i + 1}`; const ship = f.ships.find(s => s.position === position);
    return ship ? <Ship key={position} ship={ship} /> : <div className="empty-slot" key={position}>{position} · 未指定の艦位置</div>;
  })}</div></section>)}</>;
}
export default function ImportPanel({ registration, onDirty, onCancel, cancelDisabled = false }: { registration?: (deck: Deck, selected: FleetKey[]) => ReactNode; onDirty?: (dirty: boolean) => void; onCancel?: () => void; cancelDisabled?: boolean }) {
  const [text, setText] = useState('');
  const [deck, setDeck] = useState<Deck | null>(null);
  const [selected, setSelected] = useState<FleetKey[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const fileEpoch = useRef(0);
  function load(source: string) {
    try {
      const result = parseDeck(source);
      setDeck(result); setSelected(result.fleets.map(f => f.key)); setError('');
    } catch (e) { setDeck(null); setError(e instanceof Error ? e.message : '読み込みに失敗しました。'); }
  }
  let output = '';
  let outputError = '';
  if (deck) {
    try { output = exportSelected(deck, selected); } catch (e) { outputError = (e as Error).message; }
  }
  function download(content: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
      <section className="intro"><h2>編成を読み込んで、確かめる。</h2><p>航海日誌拡張版・kcanotifyのデッキビルダー v4 JSONを取り込めます。登録前の入力は再読み込みで消えます。</p>{onCancel && <button className="secondary" disabled={cancelDisabled || loading} onClick={onCancel}>登録を取り消す</button>}</section>
      <section className="panel" aria-labelledby="import-title">
        <div className="section-heading"><span className="step">01</span><h2 id="import-title">JSONを取り込む</h2></div>
        <label htmlFor="deck-input">デッキビルダー v4 JSON（最大1 MiB）</label>
        <textarea id="deck-input" spellCheck={false} value={text} placeholder={'{ "version": 4, "f1": { … } }'} onChange={e => { ++fileEpoch.current; setLoading(false); setText(e.target.value); onDirty?.(!!e.target.value); setDeck(null); setError(''); }} />
        <div className="actions"><button disabled={!text.trim() || loading} onClick={() => load(text)}>編成を読み込む</button><label className="file-label">JSONファイルを選択<input type="file" accept=".json,application/json" disabled={loading} onChange={async e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
          const epoch = ++fileEpoch.current;
          setLoading(true); setError('');
          try {
            if (file.size > MAX_BYTES) throw new Error('ファイルは1 MiB以下にしてください。');
            const source = await file.text();
            if (epoch !== fileEpoch.current) return;
            setText(source); onDirty?.(true); load(source);
          } catch (e) { if (epoch === fileEpoch.current) setError(e instanceof Error ? e.message : 'ファイルを読めませんでした。'); }
          finally { if (epoch === fileEpoch.current) setLoading(false); }
        }} /></label></div>
        {loading && <p role="status">ファイルを読み込んでいます…</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </section>
      {deck && <>
        <section className="panel" aria-labelledby="preview-title">
          <div className="section-heading"><span className="step">02</span><h2 id="preview-title">艦隊を選んで確認</h2></div>
          <p role="status">{deck.fleets.length}艦隊を読み込みました。司令部Lv {String(deck.raw.hqlv ?? '未指定')}</p>
          <fieldset><legend>表示・出力する艦隊（元の艦隊番号を保持）</legend><div className="fleet-choices">{deck.fleets.map(f => <label key={f.key}><input type="checkbox" checked={selected.includes(f.key)} onChange={e => setSelected(e.target.checked ? [...selected, f.key] : selected.filter(k => k !== f.key))} />第{f.key.slice(1)}艦隊 <small>{f.ships.filter(s => s.id).length}隻</small></label>)}</div></fieldset>
          {deck.warnings.map(w => <p className="notice" key={w}>{w}</p>)}
          {deck.fleets.filter(f => selected.includes(f.key)).map(f => <section className="fleet" key={f.key} aria-label={`第${f.key.slice(1)}艦隊`}><h3 className="fleet-title">第{f.key.slice(1)}艦隊 <small>{f.key}</small></h3>{!f.ships.length && <p>艦娘の指定はありません。</p>}<div className="ships">{Array.from({ length: Math.max(0, ...f.ships.map(s => Number(s.position.slice(1)))) }, (_, i) => {
            const position = `s${i + 1}`; const ship = f.ships.find(s => s.position === position);
            return ship ? <Ship key={position} ship={ship} /> : <div className="empty-slot" key={position}>{position} · 未指定の艦位置</div>;
          })}</div></section>)}
        </section>
        {registration?.(deck, selected)}
        <section className="panel" aria-labelledby="export-title"><div className="section-heading"><span className="step">03</span><h2 id="export-title">v4 JSONを出力</h2></div><p className="muted">空白・改行は整形します。値の型・未知項目・スロット位置は保持します。外部ツールへの実機取り込みは未確認です。</p>
          {outputError && <p role="alert" className="notice">{outputError}</p>}
          <div className="actions"><button disabled={!output} onClick={() => download(output, 'selected-deck-v4.json')}>選択艦隊をダウンロード</button><button className="secondary" onClick={() => download(exportOriginal(deck), 'original-deck-v4.json')}>原本全体をダウンロード</button></div>
          {output && <details><summary>選択艦隊の出力JSONを見る</summary><textarea aria-label="出力JSON" value={output} readOnly /></details>}
        </section>
      </>}
  </>;
}

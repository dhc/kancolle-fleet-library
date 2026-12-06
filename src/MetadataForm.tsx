import { useState } from 'react';
import { customLabel, normalizeLabels, sameLabel, type FleetInput, type Label, type LabelKind } from './library';
import { labelName } from './purposes';
import { PurposePicker } from './PurposePicker';
export type Metadata = Omit<FleetInput, 'deck'>;
export function MetadataForm({ value, onChange, labelsOnly = false }: { value: Metadata; onChange: (value: Metadata) => void; labelsOnly?: boolean }) {
  const [kind, setKind] = useState<Exclude<LabelKind, 'custom'>>('map');
  const [custom, setCustom] = useState(''); const [error, setError] = useState('');
  function add(label: Label) { onChange({ ...value, labels: normalizeLabels([...value.labels, label]) }); }
  return <div className="metadata">
    {!labelsOnly && <label>編成名<input aria-label="編成名" value={value.name} maxLength={200} onChange={e => onChange({ ...value, name: e.target.value })} /></label>}
    <div className="label-chips" aria-label="付与ラベル">{value.labels.map(l => <button className="chip secondary" key={`${l.kind}:${l.key}`} onClick={() => onChange({ ...value, labels: value.labels.filter(v => !sameLabel(v, l)) })}>{labelName(l)} ×</button>)}{!value.labels.length && <span className="muted">未分類のまま保存できます。</span>}</div>
    <details><summary>{labelsOnly ? 'ラベルを追加・検索' : 'ラベル・運用メモ・参考URLを追加／変更'}</summary>
      <div className="filters"><label>ラベルの種類<select aria-label="ラベルの種類" value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="map">海域</option><option value="quest">任務</option><option value="expedition">遠征</option></select></label></div>
      <PurposePicker key={kind} kind={kind} onSelect={add} />
      <div className="filters"><label className="grow">自由ラベル<input aria-label="自由ラベル" value={custom} maxLength={80} onChange={e => setCustom(e.target.value)} /></label><button className="secondary" onClick={() => { try { add(customLabel(custom)); setCustom(''); setError(''); } catch (e) { setError((e as Error).message); } }}>自由ラベルを付与</button></div>
      {error && <p role="alert" className="error">{error}</p>}
      {!labelsOnly && <><label>運用メモ<textarea aria-label="運用メモ" value={value.memo} maxLength={20000} onChange={e => onChange({ ...value, memo: e.target.value })} /></label>
      <label>参考URL（1行に1件、http/https）<textarea aria-label="参考URL" value={value.referenceUrls.join('\n')} onChange={e => onChange({ ...value, referenceUrls: e.target.value.split('\n') })} /></label></>}
    </details>
  </div>;
}

import { useEffect, useMemo, useState } from 'react';
import ImportPanel from './ImportPanel';
import { DetailDeck } from './DetailDeck';
import { exportOriginal, parseDeck, type Deck, type FleetKey, type JsonObject } from './deck';
import { filterRecords, importInputs, newRecord, sameLabel, updatedRecord, type FleetInput, type FleetRecord, type FleetRepository, type Label, type LabelKind } from './library';
import { IndexedDbFleetRepository } from './repository';
import { PurposePicker } from './PurposePicker';
import { labelName } from './purposes';
import { MetadataForm, type Metadata } from './MetadataForm';
import { DeckEditor } from './DeckEditor';
import { shipName } from './master';
import { BackupPanel } from './BackupPanel';
import { importName, useRegistration } from './registration';
import { quickImportUrl } from './pwa';

function Registration({ deck, selected, context, onSave }: { deck: Deck; selected: FleetKey[]; context?: Label; onSave: (inputs: FleetInput[]) => Promise<void> }) {
  const [metadata, setMetadata] = useState<Metadata>({ name: importName(deck, undefined, context), memo: '', referenceUrls: [], labels: context ? [context] : [] });
  const [mode, setMode] = useState<'set' | 'individual'>('set'); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  return <section className="panel" aria-label="編成登録"><h2>ライブラリに登録</h2><p className="muted">名前は変更しなくても保存できます。ラベル・メモは任意です。</p><MetadataForm value={metadata} onChange={setMetadata} /><label>登録単位<select aria-label="登録単位" value={mode} onChange={e => setMode(e.target.value as typeof mode)}><option value="set">選択艦隊を1つの編成セットにする</option><option value="individual">選択艦隊を1艦隊ずつ登録する</option></select></label>{error && <p className="error" role="alert">{error}</p>}<button disabled={saving || !selected.length} onClick={async () => { setSaving(true); try { await onSave(importInputs(deck, selected, mode, metadata)); } catch (e) { setError((e as Error).message); } finally { setSaving(false); } }}>{saving ? '保存中…' : 'ライブラリに保存'}</button></section>;
}
function download(raw: JsonObject) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'fleet-deck-v4.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function RecordDetail({ record, repository, onRefresh, onClose, onDirty }: { record: FleetRecord; repository: FleetRepository; onRefresh: () => Promise<void>; onClose: () => void; onDirty: (dirty: boolean) => void }) {
  const [draft, setDraft] = useState(record); const [editing, setEditing] = useState(false); const [error, setError] = useState(''); const [editError, setEditError] = useState(''); const [busy, setBusy] = useState(false); const [status, setStatus] = useState('');
  const raw = editing ? draft.deck : record.deck;
  const deck = useMemo(() => parseDeck(JSON.stringify(raw)), [raw]);
  useEffect(() => { onDirty(editing); return () => onDirty(false); }, [editing, onDirty]);
  async function action(run: () => Promise<void>) { setBusy(true); setError(''); try { await run(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  return <section id="record-detail" className="panel record-detail" aria-label="編成詳細"><div className="section-heading"><h2>{record.name}</h2><button className="secondary" onClick={() => { if (!editing || confirm('保存していない変更を破棄して閉じますか？')) onClose(); }}>詳細を閉じる</button></div>
    <p className="muted">更新 {new Date(record.updatedAt).toLocaleString('ja-JP')} · 第{deck.fleets.map(f => f.key.slice(1)).join('・第')}艦隊</p>

    {error && <p role="alert" className="error">{error}</p>}{status && <p role="status">{status}</p>}
    {editing ? <><MetadataForm value={draft} onChange={m => setDraft(d => ({ ...d, ...m }))} /><DeckEditor raw={draft.deck} onChange={deck => setDraft(d => ({ ...d, deck }))} onError={setEditError} />{editError && <p role="alert" className="error">{editError}</p>}<div className="actions"><button disabled={busy || !!editError} onClick={() => action(async () => { const next = updatedRecord(record, draft); await repository.putMany([{ record: next, expectedRevision: record.revision }]); await onRefresh(); setEditing(false); setStatus('変更を保存しました。'); })}>変更を保存</button><button disabled={busy} className="secondary" onClick={() => { if (confirm('保存していない変更を破棄しますか？')) { setDraft(record); setEditing(false); setEditError(''); } }}>編集を取り消す</button></div></> : <><div className="label-chips">{record.labels.map(l => <span className="tag" key={`${l.kind}:${l.key}`}>{labelName(l)}</span>)}{!record.labels.length && <span className="tag">未分類</span>}</div><p className="memo">{record.memo || 'メモはありません。'}</p>{record.referenceUrls.map(url => <p key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></p>)}<div className="actions"><button disabled={busy} onClick={() => { setDraft(record); setEditing(true); setStatus(''); }}>編成を編集</button><button className="secondary" disabled={editing} onClick={() => download(record.deck)}>v4 JSONをダウンロード</button><button className="secondary" disabled={editing} onClick={() => action(async () => { await navigator.clipboard.writeText(exportOriginal(parseDeck(JSON.stringify(record.deck)))); setStatus('JSONをコピーしました。'); })}>JSONをコピー</button><button className="secondary" disabled={busy} onClick={() => action(async () => { const copy = newRecord({ ...record, name: `${record.name.slice(0, 190)}（複製）` }); await repository.putMany([{ record: copy, expectedRevision: null }]); await onRefresh(); setStatus('複製を登録しました。'); })}>複製</button><button className="secondary danger" disabled={busy} onClick={() => { if (confirm(`「${record.name}」を削除しますか？元に戻せません。`)) void action(async () => { await repository.remove(record.id, record.revision); await onRefresh(); onClose(); }); }}>削除</button></div></>}
    <DetailDeck deck={deck} />
<details><summary>保存済みJSONを見る</summary><textarea aria-label="保存済みJSON" readOnly value={JSON.stringify(record.deck, null, 2)} /></details>
  </section>;
}
export default function App({ repository: supplied, cloud = false, owner = 'local', onDirty }: { repository?: FleetRepository; cloud?: boolean; owner?: string; onDirty?: (value: boolean) => void } = {}) {
  const repository = useMemo(() => supplied ?? new IndexedDbFleetRepository(), [supplied]);
  const [records, setRecords] = useState<FleetRecord[]>([]); const [ready, setReady] = useState(false); const [error, setError] = useState('');
  const [tab, setTab] = useState<'all' | Exclude<LabelKind, 'custom'>>('all'); const [context, setContext] = useState<Label>(); const [unclassified, setUnclassified] = useState(false); const [search, setSearch] = useState(''); const [labelFilter, setLabelFilter] = useState('');
  const [importing, setImporting] = useState(true); const [importKey, setImportKey] = useState(0); const [detailId, setDetailId] = useState<string>(); const [status, setStatus] = useState('');
  const [dirty, setDirty] = useState(false);
  const [detailSequence, setDetailSequence] = useState(0);
  const register = useRegistration(repository, owner);
  const [registering, setRegistering] = useState(false);
  function clearRegistration() {
    setImportKey(k => k + 1); setDirty(false); setImporting(false);
  }
  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false); }, [dirty, onDirty]);
  const canLeave = () => !dirty || confirm('保存していない入力・変更を破棄して移動しますか？');
  useEffect(() => { if (!dirty) return; const handler = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler); }, [dirty]);
  useEffect(() => { if (detailId) document.getElementById('record-detail')?.scrollIntoView({ block: 'start' }); }, [detailId]);
  async function refresh() { const rows = await repository.list(); setRecords(rows); }
  async function reload() { try { const rows = await repository.list(); setRecords(rows); if (rows.length) setImporting(false); setReady(true); setError(''); } catch (e) { setError((e as Error).message); setReady(false); } }
  useEffect(() => { void reload(); }, [repository]);
  useEffect(() => { const listener = () => { if (!dirty && document.visibilityState === 'visible') void reload(); }; window.addEventListener('focus', listener); return () => window.removeEventListener('focus', listener); }, [repository, dirty]);
  const labels = [...new Map(records.flatMap(r => r.labels).map(l => [`${l.kind}:${l.key}`, l])).values()];
  const activeLabel = context ?? labels.find(l => `${l.kind}:${l.key}` === labelFilter);
  const filtered = filterRecords(records, search, activeLabel, unclassified);
  const detail = records.find(r => r.id === detailId);
  return <><header><div className="header-inner"><span className="mark" aria-hidden="true">⚓</span><div><p className="eyebrow">KANCOLLE FLEET LIBRARY</p><h1>艦これ編成ライブラリ</h1></div><span className="badge">{cloud ? 'クラウド保存' : 'ローカル保存'} · Phase 4</span></div></header><main>
    <p className="notice">{cloud ? 'ログイン中のアカウントのクラウドライブラリです。ローカルデータは自動移行・削除しません。' : 'このブラウザに保存するローカル試作です。別端末には同期されません。ブラウザのデータ削除で失われます。クラウド保存とは別領域です。'}</p>
    <BackupPanel repository={repository} cloud={cloud} locked={dirty} onChanged={reload} />
    <nav className="tabs" aria-label="目的別ナビゲーション">{([['map', '海域'], ['quest', '任務'], ['expedition', '遠征'], ['all', '全編成']] as const).map(([key, name]) => <button key={key} className={tab === key ? '' : 'secondary'} aria-current={tab === key ? 'page' : undefined} onClick={() => { if (!canLeave()) return; setDirty(false); setTab(key); setContext(undefined); setUnclassified(false); setLabelFilter(''); setDetailId(undefined); setImporting(false); setSearch(''); }}>{name}</button>)}</nav>
    {error && <p role="alert" className="error">{error}</p>}
    {!ready && !error && <p role="status">ライブラリを読み込んでいます…</p>}
    {tab !== 'all' && <section className="panel" aria-label="目的を選択"><h2>{tab === 'map' ? '海域から取り出す' : tab === 'quest' ? '任務から取り出す' : '遠征から取り出す'}</h2><PurposePicker key={tab} kind={tab} selected={context} records={records} onSelect={l => { if (!canLeave()) return; setDirty(false); setContext(l); setDetailId(undefined); setImporting(false); setSearch(''); document.getElementById('record-list')?.scrollIntoView({ block: 'start' }); }} /></section>}
    <section id="record-list" className="panel" aria-label="編成一覧"><div className="section-heading"><h2>{context ? labelName(context) : unclassified ? '未分類の編成' : '全編成'}</h2><span className="count">{filtered.length}件</span></div>
      <div className="actions"><button disabled={!ready} onClick={() => { if (!canLeave()) return; setDirty(false); setImportKey(k => k + 1); setImporting(true); setDetailId(undefined); }}>編成を追加{context ? '（この目的）' : ''}</button><a href={quickImportUrl}>編成の簡易登録</a><button className="secondary" onClick={() => { if (canLeave()) { setDirty(false); setDetailId(undefined); void reload(); } }}>一覧を再読み込み</button></div>
      <div className="filters"><label className="grow">ライブラリ検索<input aria-label="ライブラリ検索" value={search} onChange={e => setSearch(e.target.value)} placeholder="編成名・ラベル・メモ" /></label>{!context && <><label>ラベル絞り込み<select aria-label="ラベル絞り込み" value={labelFilter} onChange={e => setLabelFilter(e.target.value)}><option value="">すべてのラベル</option>{labels.map(l => <option key={`${l.kind}:${l.key}`} value={`${l.kind}:${l.key}`}>{labelName(l)}</option>)}</select></label><label className="check"><input type="checkbox" checked={unclassified} onChange={e => setUnclassified(e.target.checked)} />未分類のみ</label></>}</div>
      <div className="record-grid">{filtered.map(r => { const deck = parseDeck(JSON.stringify(r.deck)); return <button className="record-card secondary" key={r.id} onClick={() => { if (!canLeave()) return; setDirty(false); setDetailSequence(n => n + 1); setDetailId(r.id); setImporting(false); }}><strong>{r.name}</strong><span>{deck.fleets.map(f => `第${f.key.slice(1)}艦隊: ${f.ships.filter(s => s.id).map(s => shipName(s.id)).join('・') || '艦指定なし'}`).join(' / ')}</span><span className="label-chips">{r.labels.length ? r.labels.map(l => <span className="tag" key={`${l.kind}:${l.key}`}>{labelName(l)}</span>) : '未分類'}</span><span className="excerpt">{r.memo.slice(0, 100)}</span><small>更新 {new Date(r.updatedAt).toLocaleString('ja-JP')}</small></button>; })}</div>
      {ready && !filtered.length && <p className="muted">該当する編成はありません。この目的から登録するか、未分類で保存できます。</p>}
    </section>
    {status && <p role="status">{status}</p>}
    {detail && <RecordDetail key={`${detail.id}:${detail.revision}:${detailSequence}`} record={detail} repository={repository} onRefresh={refresh} onClose={() => setDetailId(undefined)} onDirty={setDirty} />}
    {importing && <ImportPanel key={importKey} onDirty={setDirty} cancelDisabled={registering} onCancel={() => {
      if (!canLeave()) return;
      clearRegistration(); setDetailId(undefined); setStatus('登録を取り消しました。');
    }} registration={(deck, selected) => <Registration key={JSON.stringify(deck.raw)} deck={deck} selected={selected} context={context} onSave={async inputs => {
      if (!ready) throw new Error('保存領域を読み込めていません。既存データを確認してください。');
      setRegistering(true);
      try {
        const created = await register(inputs, String(importKey));
        setRecords(rows => [...rows, ...created]); clearRegistration(); setDetailId(created[0].id); setStatus(`${created.length}件の編成を登録しました。`);
      } finally { setRegistering(false); }
    }} />} />}
    <footer>非公式の個人制作アプリ · マスター出典: <a href="https://github.com/antest1/kcanotify-gamedata">kcanotify-gamedata</a> / <a href="https://github.com/KC3Kai/kc3-translations">KC3Kai</a> · <a href={`${import.meta.env.BASE_URL}licenses/antest1.txt`}>MIT (antest1)</a> / <a href={`${import.meta.env.BASE_URL}licenses/KC3Kai.txt`}>MIT (KC3Kai)</a> · <a href={`${import.meta.env.BASE_URL}licenses/npm-notices.txt`}>依存ライブラリのライセンス</a></footer>
  </main></>;
}

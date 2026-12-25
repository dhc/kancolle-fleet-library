import { useLayoutEffect, useRef, useEffect, useMemo, useState } from 'react';
import QuickImport from './QuickImport';
import { DetailDeck } from './DetailDeck';
import { exportOriginal, parseDeck, type JsonObject } from './deck';
import {
  filterRecords,
  isMemoDeck,
  memoText,
  editableRecord,
  newRecord,
  updatedRecord,
  type FleetRecord,
  type FleetRepository,
  type Label,
  type LabelKind,
} from './library';
import { IndexedDbFleetRepository } from './repository';
import { PurposePicker } from './PurposePicker';
import { labelName } from './purposes';
import { MetadataForm, Memo, tabs } from './MetadataForm';
import { DeckEditor } from './DeckEditor';
import { shipName } from './master';
import { BackupPanel } from './BackupPanel';

import { quickImportUrl } from './pwa';

function download(raw: JsonObject) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'fleet-deck-v4.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function RecordDetail({
  owner,
  record,
  repository,
  onRefresh,
  onClose,
  onDirty,
}: {
  owner: string;
  record: FleetRecord;
  repository: FleetRepository;
  onRefresh: () => Promise<void>;
  onClose: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState(record);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [editError, setEditError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const view = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (view.current) view.current.scrollTop = 0;
  }, [editing]);
  const raw = editing ? draft.deck : record.deck;
  const memoOnly = isMemoDeck(raw);
  const deck = useMemo(() => parseDeck(JSON.stringify(raw)), [raw]);
  useEffect(() => {
    onDirty(editing);
    return () => onDirty(false);
  }, [editing, onDirty]);
  async function action(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await run();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section ref={view} id="record-detail" className="panel record-detail" aria-label="編成詳細">
      <div className="section-heading">
        <h2>{record.name}</h2>
        <button
          className="link back"
          disabled={busy}
          onClick={() => {
            if (!editing || confirm('保存していない変更を破棄して閉じますか？')) onClose();
          }}
        >
          詳細を閉じる
        </button>
      </div>
      <p className="muted">
        更新 {new Date(record.updatedAt).toLocaleString('ja-JP')} · {memoOnly ? 'メモ' : `第${deck.fleets.map((f) => f.key.slice(1)).join('・第')}艦隊`}
      </p>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {editing ? (
        <>
          <MetadataForm owner={owner} nameLabel={memoOnly ? 'タイトル' : '編成名'} value={draft} onChange={(m) => setDraft((d) => ({ ...d, ...m }))} />
          {draft.referenceUrls.length > 0 && (
            <>
              <small>メモの文字数上限を超えるため、以前のURLは別に保持します。</small>
              <Memo text={draft.referenceUrls.join('\n')} />
            </>
          )}
          {!memoOnly && <DeckEditor raw={draft.deck} onChange={(deck) => setDraft((d) => ({ ...d, deck }))} onError={setEditError} />}
          {editError && (
            <p role="alert" className="error">
              {editError}
            </p>
          )}
          <div className="actions">
            <button
              disabled={busy || !!editError}
              onClick={() =>
                action(async () => {
                  const next = updatedRecord(record, draft);
                  await repository.putMany([{ record: next, expectedRevision: record.revision }]);
                  await onRefresh();
                  setEditing(false);
                  setStatus('変更を保存しました。');
                })
              }
            >
              変更を保存
            </button>
            <button
              disabled={busy}
              className="secondary"
              onClick={() => {
                if (confirm('保存していない変更を破棄しますか？')) {
                  setDraft(record);
                  setEditing(false);
                  setEditError('');
                }
              }}
            >
              編集を取り消す
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="label-chips">
            {record.labels
              .filter((l) => l.kind !== 'custom')
              .map((l) => (
                <span className={'tag ' + l.kind} key={`${l.kind}:${l.key}`}>
                  {labelName(l)}
                </span>
              ))}
            {!record.labels.some((l) => l.kind !== 'custom') && <span className="tag">未分類</span>}
          </div>
          <Memo text={memoText(record)} />
          <details>
            <summary>その他の操作</summary>
            <div className="actions">
              <button className="secondary" hidden={memoOnly} disabled={editing} onClick={() => download(record.deck)}>
                v4 JSONをダウンロード
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    const copy = newRecord({ ...record, name: `${record.name.slice(0, 190)}（複製）` });
                    await repository.putMany([{ record: copy, expectedRevision: null }]);
                    await onRefresh();
                    setStatus('複製を登録しました。');
                  })
                }
              >
                複製
              </button>
              <button
                className="secondary danger"
                disabled={busy}
                onClick={() => {
                  if (confirm(`「${record.name}」を削除しますか？元に戻せません。`))
                    void action(async () => {
                      await repository.remove(record.id, record.revision);
                      await onRefresh();
                      onClose();
                    });
                }}
              >
                削除
              </button>
            </div>
          </details>
        </>
      )}
      {!memoOnly && <DetailDeck deck={deck} />}
      {!memoOnly && <details>
        <summary>保存済みJSONを見る</summary>
        <textarea aria-label="保存済みJSON" readOnly value={JSON.stringify(record.deck, null, 2)} />
      </details>}
      {!editing && (
        <div className="dock">
          <button
            hidden={memoOnly}
            disabled={editing}
            onClick={() =>
              action(async () => {
                await navigator.clipboard.writeText(exportOriginal(parseDeck(JSON.stringify(record.deck))));
                setStatus('JSONをコピーしました。');
              })
            }
          >
            JSONをコピー
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              setDraft(editableRecord(record));
              setEditing(true);
              setStatus('');
            }}
          >
            編成を編集
          </button>
        </div>
      )}
    </section>
  );
}
export default function App({
  repository: supplied,
  cloud = false,
  owner = 'local',
  onDirty,
}: { repository?: FleetRepository; cloud?: boolean; owner?: string; onDirty?: (value: boolean) => void } = {}) {
  const repository = useMemo(() => supplied ?? new IndexedDbFleetRepository(), [supplied]);
  const [records, setRecords] = useState<FleetRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'all' | Exclude<LabelKind, 'custom'>>('all');
  const [context, setContext] = useState<Label>();
  const [unclassified, setUnclassified] = useState(false);
  const [search, setSearch] = useState('');
  const [labelFilter, setLabelFilter] = useState('');
  const [importing, setImporting] = useState(false);
  const [detailId, setDetailId] = useState<string>();
  const [status, setStatus] = useState('');
  const [savingImport, setSavingImport] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [detailSequence, setDetailSequence] = useState(0);
  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);
  const canLeave = () => !savingImport && (!dirty || confirm('保存していない入力・変更を破棄して移動しますか？'));
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  async function refresh() {
    const rows = await repository.list();
    setRecords(rows);
  }
  async function reload() {
    try {
      const rows = await repository.list();
      setRecords(rows);
      setReady(true);
      setError('');
    } catch (e) {
      setError((e as Error).message);
      setReady(false);
    }
  }
  useEffect(() => {
    void reload();
  }, [repository]);
  useEffect(() => {
    const listener = () => {
      if (!dirty && document.visibilityState === 'visible') void reload();
    };
    window.addEventListener('focus', listener);
    return () => window.removeEventListener('focus', listener);
  }, [repository, dirty]);
  const labels = [
    ...new Map(
      records
        .flatMap((r) => r.labels)
        .filter((l) => l.kind !== 'custom')
        .map((l) => [`${l.kind}:${l.key}`, l]),
    ).values(),
  ];
  const activeLabel = context ?? labels.find((l) => `${l.kind}:${l.key}` === labelFilter);
  const filtered = useMemo(
    () => filterRecords(records, search, activeLabel, unclassified),
    [records, search, activeLabel, unclassified],
  );
  const summaries = useMemo(
    () =>
      new Map(
        records.map((r) => {
          const deck = parseDeck(JSON.stringify(r.deck));
          return [
            r.id,
            isMemoDeck(r.deck) ? 'メモ' : deck.fleets
              .map(
                (f) =>
                  '第' +
                  f.key.slice(1) +
                  '艦隊: ' +
                  (f.ships
                    .filter((s) => s.id)
                    .map((s) => shipName(s.id))
                    .join('・') || '艦指定なし'),
              )
              .join(' / '),
          ];
        }),
      ),
    [records],
  );
  const detail = records.find((r) => r.id === detailId);

  const panes = useRef<HTMLElement>(null);
  const scroll = useRef(0);
  const showing = !!detail || importing;
  useLayoutEffect(() => {
    if (panes.current) panes.current.scrollTop = showing ? 0 : scroll.current;
  }, [showing, context, tab]);
  function leave() {
    if (!canLeave()) return false;
    setDirty(false);
    setDetailId(undefined);
    setImporting(false);
    setStatus('');
    return true;
  }
  function reset() {
    scroll.current = 0;
    setContext(undefined);
    setSearch('');
    setUnclassified(false);
    setLabelFilter('');
  }
  return (
    <div className="workspace">
      <header className="line">
        <h1>⚓ 編成ライブラリ</h1>
        <button
          className="add"
          aria-label={context ? '編成を追加（この目的）' : '編成を追加'}
          disabled={!ready || importing}
          onClick={() => {
            if (leave()) setImporting(true);
          }}
        >
          ＋ 追加
        </button>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!ready && !error && <p role="status">読み込み中…</p>}
      <main
        ref={panes}
        onScroll={(e) => {
          if (!showing) scroll.current = e.currentTarget.scrollTop;
        }}
        className={
          'panes ' +
          (tab !== 'all' && !context ? 'picking ' : '') +
          (importing ? 'adding' : detail ? 'reading' : 'browsing')
        }
      >
        <aside>
          <nav className="tabs" aria-label="目的別ナビゲーション">
            {([['all', '全編成'], ...tabs] as const).map(([key, n]) => (
              <button
                key={key}
                aria-current={tab === key ? 'page' : undefined}
                onClick={() => {
                  if (leave()) {
                    setTab(key);
                    reset();
                  }
                }}
              >
                {n}
              </button>
            ))}
          </nav>
          {tab !== 'all' ? (
            <section className={context ? 'chosen' : ''} aria-label="目的を選択">
              {context && (
                <button
                  className="link change"
                  onClick={() => {
                    if (leave()) reset();
                  }}
                >
                  ‹ 選び直す
                </button>
              )}
              <h2>{tab === 'map' ? '海域' : tab === 'quest' ? '任務' : '遠征'}から取り出す</h2>
              <PurposePicker
                key={tab}
                kind={tab}
                selected={context}
                records={records}
                onSelect={(l) => {
                  if (leave()) {
                    reset();
                    setContext(l);
                  }
                }}
              />
            </section>
          ) : (
            <div className="filters">
              <label>
                ラベル絞り込み
                <select
                  aria-label="ラベル絞り込み"
                  value={labelFilter}
                  onChange={(e) => {
                    if (leave()) {
                      setUnclassified(false);
                      setLabelFilter(e.target.value);
                    }
                  }}
                >
                  <option value="">すべてのラベル</option>
                  {labels.map((l) => (
                    <option key={l.kind + l.key} value={l.kind + ':' + l.key}>
                      {labelName(l)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={unclassified}
                  onChange={(e) => {
                    if (leave()) {
                      setLabelFilter('');
                      setUnclassified(e.target.checked);
                    }
                  }}
                />
                未分類のみ
              </label>
            </div>
          )}
          <div className={tab === 'all' ? 'tools' : 'tools extra'}>
            <a href={quickImportUrl}>編成の簡易登録</a>
            <details className="settings">
              <summary>管理・設定</summary>
              <button
                className="link"
                onClick={() => {
                  if (leave()) void reload();
                }}
              >
                一覧を再読み込み
              </button>
              <small>{cloud ? 'クラウド保存' : 'このブラウザにのみ保存されます。データ削除にご注意ください。'}</small>
              <BackupPanel repository={repository} cloud={cloud} locked={dirty} onChanged={reload} />
              <footer>
                非公式の個人制作アプリ · マスター出典:{' '}
                <a href="https://github.com/antest1/kcanotify-gamedata">kcanotify-gamedata</a> /{' '}
                <a href="https://github.com/KC3Kai/kc3-translations">KC3Kai</a> ·{' '}
                <a href={`${import.meta.env.BASE_URL}licenses/antest1.txt`}>MIT (antest1)</a> /{' '}
                <a href={`${import.meta.env.BASE_URL}licenses/KC3Kai.txt`}>MIT (KC3Kai)</a> ·{' '}
                <a href={`${import.meta.env.BASE_URL}licenses/npm-notices.txt`}>依存ライブラリのライセンス</a>
              </footer>
            </details>
          </div>
        </aside>
        <section id="record-list" aria-label="編成一覧" key={tab + (context?.key ?? '')}>
          <div className="line">
            <h2>{activeLabel ? labelName(activeLabel) : unclassified ? '未分類の編成' : '全編成'}</h2>
            <small>{filtered.length}件</small>
          </div>
          <input
            type="search"
            aria-label="ライブラリ検索"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="編成名・ラベル・メモ"
          />
          <div className="record-grid">
            {filtered.map((r) => {
              return (
                <button
                  aria-pressed={r.id === detailId}
                  className="record-card secondary"
                  key={r.id}
                  onClick={() => {
                    if (!canLeave()) return;
                    setStatus('');
                    setDirty(false);
                    setDetailSequence((n) => n + 1);
                    setDetailId(r.id);
                    setImporting(false);
                  }}
                >
                  <strong>{r.name}</strong>
                  <span>{summaries.get(r.id)}</span>
                  <span className="label-chips">
                    {r.labels.some((l) => l.kind !== 'custom')
                      ? r.labels
                          .filter((l) => l.kind !== 'custom')
                          .map((l) => (
                            <span className={'tag ' + l.kind} key={`${l.kind}:${l.key}`}>
                              {labelName(l)}
                            </span>
                          ))
                      : '未分類'}
                  </span>
                  <span className="excerpt">{r.memo.slice(0, 100)}</span>
                  <small>更新 {new Date(r.updatedAt).toLocaleString('ja-JP')}</small>
                </button>
              );
            })}
          </div>
          {ready && !filtered.length && (
            <p className="muted">該当する編成はありません。この目的から登録するか、未分類で保存できます。</p>
          )}
        </section>

        {importing ? (
          <QuickImport
            repository={repository}
            owner={owner}
            embedded={{
              setSaving: setSavingImport,
              context,
              dirty: setDirty,
              cancel: leave,
              done: (created) => {
                setSavingImport(false);
                setRecords((rows) => [...rows, ...created]);
                setDirty(false);
                setImporting(false);
                setDetailId(created[0].id);
                setStatus(created.length + '件の編成を登録しました。');
              },
            }}
          />
        ) : detail ? (
          <RecordDetail
            owner={owner}
            key={detail.id + ':' + detail.revision + ':' + detailSequence}
            record={detail}
            repository={repository}
            onRefresh={refresh}
            onClose={() => {
              setDetailId(undefined);
              setStatus('');
            }}
            onDirty={setDirty}
          />
        ) : (
          <div className="placeholder">一覧から編成を選択してください</div>
        )}
      </main>
      {status && <small role="status">{status}</small>}
    </div>
  );
}

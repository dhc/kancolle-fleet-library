import { useEffect, useRef, useState } from 'react';
import { MAX_BYTES, parseDeck, type Deck, type FleetKey } from './deck';
import { importInputs, memoDeck, type FleetRecord, type FleetRepository, type Label } from './library';
import { ImportPanel } from './ImportPanel';
import { MetadataForm, type Metadata } from './MetadataForm';
import { quickImportUrl, shareInbox } from './pwa';
import { labelName } from './purposes';
import { importName, useRegistration } from './registration';

const base = import.meta.env.BASE_URL;
const unavailable = '共有データの期限が切れたか、このアカウントでは開けません。';
const clipboardFallback = 'クリップボードを読み込めません。下の入力欄に貼り付けてください。';

export function QuickImportGuest({ shareId }: { shareId?: string }) {
  const [error, setError] = useState('');
  return (
    <main>
      <h1>編成の簡易登録</h1>
      <p>
        {shareId
          ? '共有した編成を開くには Google でログインしてください。ログイン後に保存先を確認し、保存を押してください。'
          : 'Google でログインして、編成を簡易登録できます。'}
      </p>
      <button
        className="secondary"
        onClick={async () => {
          try {
            if (shareId) await shareInbox('discard', shareId);
            location.assign(base);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        取り消してライブラリへ
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </main>
  );
}

export default function QuickImport({
  repository,
  owner,
  shareId,
  shareError,
  embedded,
}: {
  embedded?: {
    setSaving: (value: boolean) => void;
    context?: Label;
    dirty: (d: boolean) => void;
    cancel: () => void;
    done: (rows: FleetRecord[]) => void;
  };
  repository: FleetRepository;
  owner: string;
  shareId?: string;
  shareError?: boolean;
}) {
  const [source, setSource] = useState('');
  const [deck, setDeck] = useState<Deck | null>(null);
  const [selected, setSelected] = useState<FleetKey[]>([]);
  const [draft, setDraft] = useState<Metadata>();
  const [memoOnly, setMemoOnly] = useState(false);
  const [mode, setMode] = useState<'set' | 'individual'>('set');
  const context = embedded?.context;

  const [error, setError] = useState(shareError ? '共有データを受信できませんでした。JSONを貼り付けてください。' : '');
  const [reading, setReading] = useState(!!shareId);
  const [expiresAt, setExpiresAt] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const busy = useRef(false);
  const inputEpoch = useRef(0);
  const [activeShareId, setActiveShareId] = useState(shareId);
  const individual = !activeShareId && selected.length > 1;
  const register = useRegistration(repository, owner);

  function load(text: string) {
    setSaved('');
    setSource(text);
    embedded?.dirty(!!text);
    try {
      const parsed = parseDeck(text);
      setDeck(parsed);
      setDraft(undefined);
      setMode('set');
      setSelected(parsed.fleets.map((fleet) => fleet.key));
      setError('');
    } catch (e) {
      setDeck(null);
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    const epoch = ++inputEpoch.current;
    if (activeShareId) {
      void shareInbox('claim', activeShareId, owner)
        .then((draft) => {
          if (epoch !== inputEpoch.current) return;
          if (!draft) setError(unavailable);
          else {
            setExpiresAt(draft.expiresAt);
            load(draft.source);
          }
        })
        .catch((e) => {
          if (epoch === inputEpoch.current) setError(e.message);
        })
        .finally(() => {
          if (epoch === inputEpoch.current) setReading(false);
        });
    }
    return () => {
      ++inputEpoch.current;
    };
  }, [owner, activeShareId, shareError]);

  useEffect(() => {
    if (!expiresAt || !activeShareId) return;
    const timer = window.setTimeout(
      () => {
        setDeck(null);
        setSource('');
        setError(unavailable);
        void shareInbox('purge').catch(() => undefined);
      },
      Math.max(0, expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [expiresAt, activeShareId]);

  async function readClipboard() {
    const epoch = ++inputEpoch.current;
    setReading(true);
    setError('');
    try {
      const text = await navigator.clipboard.readText();
      if (epoch === inputEpoch.current) load(text);
    } catch {
      if (epoch === inputEpoch.current) setError(clipboardFallback);
    } finally {
      if (epoch === inputEpoch.current) setReading(false);
    }
  }

  const name = memoOnly ? (context ? `${context.name}のメモ` : 'メモ') : deck ? importName(deck, selected, context) : '';
  const metadata: Metadata = draft ?? { name, labels: context ? [context] : [], memo: '', referenceUrls: [] };
  async function save() {
    if (busy.current || (!memoOnly && (!deck || !selected.length))) return;
    busy.current = true;
    setSaving(true);
    embedded?.setSaving(true);
    setError('');
    try {
      const inputs = memoOnly ? [{ ...metadata, deck: memoDeck() }] : importInputs(deck!, selected, individual ? mode : 'set', metadata);
      if (activeShareId && !(await shareInbox('claim', activeShareId, owner))) throw new Error(unavailable);
      const created = await register(inputs, String(inputEpoch.current), activeShareId);
      if (embedded) {
        embedded.done(created);
        return;
      }
      if (activeShareId) {
        await shareInbox('discard', activeShareId, owner).catch(() => undefined);
      }
      history.replaceState(history.state, '', base);
      setExpiresAt(undefined);
      setDeck(null);
      setSource('');
      setSelected([]);
      setDraft(undefined);
      setMemoOnly(false);
      setReading(false);
      ++inputEpoch.current;
      setActiveShareId(undefined);
      setSaved(memoOnly ? 'メモ' : '編成');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy.current = false;
      setSaving(false);
      embedded?.setSaving(false);
    }
  }

  async function cancel(destination: string) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    embedded?.setSaving(true);
    try {
      if (activeShareId) await shareInbox('discard', activeShareId, owner);
      ++inputEpoch.current;
      setDeck(null);
      setSource('');
      setSelected([]);
      setDraft(undefined);
      setExpiresAt(undefined);
      location.assign(destination);
    } catch (e) {
      setError((e as Error).message);
      busy.current = false;
      setSaving(false);
      embedded?.setSaving(false);
    }
  }

  async function readFile(file?: File) {
    if (!file || saving) return;
    const epoch = ++inputEpoch.current;
    setReading(true);
    setError('');
    try {
      if (file.size > MAX_BYTES) throw new Error('ファイルは1 MiB以下にしてください。');
      const text = await file.text();
      if (epoch === inputEpoch.current) load(text);
    } catch (e) {
      if (epoch === inputEpoch.current) setError((e as Error).message);
    } finally {
      if (epoch === inputEpoch.current) setReading(false);
    }
  }
  return (
    <section className="quick-import" aria-label={embedded ? '編成登録' : '簡易登録'}>
      <div className="line">
        <h1>{memoOnly ? 'メモを登録' : deck ? '登録内容の確認' : embedded ? '編成を追加' : '編成の簡易登録'}</h1>
        <button className="link" disabled={saving} onClick={() => (embedded ? embedded.cancel() : void cancel(base))}>
          {embedded ? '登録を取り消す' : '取り消してライブラリへ'}
        </button>
      </div>
      {saved && (
        <p role="status">
          {saved}を登録しました。 <a href={base}>編成ライブラリを開く</a>
        </p>
      )}
      <fieldset disabled={saving}>
        {reading && <p role="status">編成JSONを読み込んでいます…</p>}
        {!deck && !memoOnly && !activeShareId && (
          <div
            className="intake"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void readFile(e.dataTransfer.files[0]);
            }}
          >
            {context && <span className="tag">{labelName(context)}</span>}
            <button className="secondary" disabled={reading} onClick={() => {
              ++inputEpoch.current; setSource(''); setError(''); setSaved(''); setMemoOnly(true); embedded?.dirty(true);
            }}>JSONなしでメモを登録</button>
            <p>デッキビルダー v4 JSON（最大1 MiB）</p>
            <button disabled={reading} onClick={() => void readClipboard()}>
              クリップボードから読み込む
            </button>
            <label className="filePicker">
              JSONファイルを選択
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  void readFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <textarea
              aria-label="デッキビルダー v4 JSON（最大1 MiB）"
              placeholder="ここにJSONを貼り付け"
              spellCheck={false}
              value={source}
              onPaste={(e) => {
                const t = e.clipboardData.getData('text/plain');
                if (t) {
                  e.preventDefault();
                  ++inputEpoch.current;
                  setReading(false);
                  load(t);
                }
              }}
              onChange={(e) => {
                ++inputEpoch.current;
                setReading(false);
                setSource(e.target.value);
                embedded?.dirty(!!e.target.value);
                setError('');
              }}
            />
            <small>貼り付けると自動で読み込みます。ファイルのドロップもできます。</small>
            {source && (
              <button disabled={reading} onClick={() => load(source)}>
                編成を読み込む
              </button>
            )}
          </div>
        )}
        {deck && (
          <>
            <div className="line">
              <p role="status">
                {deck.fleets.length}艦隊を読み込みました。司令部Lv {String(deck.raw.hqlv ?? '未指定')}
              </p>
              {!activeShareId && (
                <button
                  className="link"
                  onClick={() => {
                    if (draft && !confirm('入力した編成名・ラベル・メモを破棄して読み直しますか？')) return;
                    setDeck(null);
                    setError('');
                    ++inputEpoch.current;
                  }}
                >
                  読み直す
                </button>
              )}
            </div>
            <ImportPanel deck={deck} selected={selected} select={setSelected} />
            {individual && (
              <label>
                登録単位
                <select aria-label="登録単位" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
                  <option value="set">まとめて1件</option>
                  <option value="individual">艦隊ごとに保存</option>
                </select>
              </label>
            )}
            <MetadataForm owner={owner} value={metadata} onChange={setDraft} />
          </>
        )}
        {memoOnly && <>
          <p>記事のURLや覚えておきたいことをメモに貼り付けて保存できます。</p>
          <MetadataForm owner={owner} nameLabel="タイトル" value={metadata} onChange={setDraft} />
        </>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {activeShareId && !deck && !reading && (
          <button onClick={() => void cancel(quickImportUrl)}>共有を取り消して貼り付ける</button>
        )}
        <div className="dock" hidden={!deck && !memoOnly}>
          <button
            aria-label="ライブラリに保存"
            disabled={(!memoOnly && (!deck || !selected.length)) || reading}
            onClick={() => void save()}
          >
            {saving
              ? '保存中…'
              : memoOnly ? 'メモを保存' : selected.length + '艦隊を保存' + (individual && mode === 'individual' ? '（個別）' : '')}
          </button>
        </div>
      </fieldset>
    </section>
  );
}

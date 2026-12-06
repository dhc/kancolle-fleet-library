import { useEffect, useRef, useState } from 'react';
import { parseDeck, type Deck, type FleetKey } from './deck';
import { importInputs, normalizeLabels, sameLabel, type FleetRepository, type Label } from './library';
import { shipName } from './master';
import { MetadataForm, type Metadata } from './MetadataForm';
import { quickImportUrl, shareInbox } from './pwa';
import { labelName } from './purposes';
import { importName, recentLabels, useRegistration } from './registration';

const base = import.meta.env.BASE_URL;
const unavailable = '共有データの期限が切れたか、このアカウントでは開けません。';
const clipboardFallback = 'クリップボードを読み込めません。下の入力欄に貼り付けてください。';

export function QuickImportGuest({ shareId }: { shareId?: string }) {
  const [error, setError] = useState('');
  return <main><h1>編成の簡易登録</h1>
    <p>{shareId ? '共有した編成を開くには Google でログインしてください。ログイン後に保存先を確認し、保存を押してください。' : 'Google でログインして、編成を簡易登録できます。'}</p>
    <button className="secondary" onClick={async () => {
      try {
        if (shareId) await shareInbox('discard', shareId);
        location.assign(base);
      } catch (e) { setError((e as Error).message); }
    }}>取り消してライブラリへ</button>
    {error && <p role="alert" className="error">{error}</p>}
  </main>;
}

export default function QuickImport({ repository, owner, shareId, shareError }: {
  repository: FleetRepository; owner: string; shareId?: string; shareError: boolean;
}) {
  const [source, setSource] = useState('');
  const [deck, setDeck] = useState<Deck | null>(null);
  const [selected, setSelected] = useState<FleetKey[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [recent] = useState(() => recentLabels(owner));
  const [error, setError] = useState(shareError ? '共有データを受信できませんでした。JSONを貼り付けてください。' : '');
  const [reading, setReading] = useState(!!shareId);
  const [expiresAt, setExpiresAt] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const busy = useRef(false);
  const inputEpoch = useRef(0);
  const autoRead = useRef<Promise<string | undefined> | null>(null);
  const register = useRegistration(repository, owner);

  function load(text: string) {
    setSource(text);
    try {
      const parsed = parseDeck(text);
      setDeck(parsed);
      setSelected(parsed.fleets.map(fleet => fleet.key));
      setError('');
    } catch (e) {
      setDeck(null);
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    const epoch = ++inputEpoch.current;
    if (shareId) {
      void shareInbox('claim', shareId, owner).then(draft => {
        if (epoch !== inputEpoch.current) return;
        if (!draft) setError(unavailable);
        else {
          setExpiresAt(draft.expiresAt);
          load(draft.source);
        }
      }).catch(e => {
        if (epoch === inputEpoch.current) setError(e.message);
      }).finally(() => {
        if (epoch === inputEpoch.current) setReading(false);
      });
    } else if (!shareError && navigator.clipboard?.readText && navigator.permissions) {
      autoRead.current ??= navigator.permissions.query({ name: 'clipboard-read' as PermissionName })
        .then(permission => permission.state === 'granted' && document.hasFocus() ? navigator.clipboard.readText() : undefined)
        .catch(() => undefined);
      void autoRead.current.then(text => {
        if (epoch === inputEpoch.current && text?.trim()) load(text);
      });
    }
    return () => { ++inputEpoch.current; };
  }, [owner, shareId, shareError]);

  useEffect(() => {
    if (!expiresAt || !shareId) return;
    const timer = window.setTimeout(() => {
      setDeck(null);
      setSource('');
      setError(unavailable);
      void shareInbox('purge').catch(() => undefined);
    }, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt, shareId]);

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

  const name = deck ? importName(deck, selected) : '';
  const metadata: Metadata = { name, labels, memo: '', referenceUrls: [] };
  async function save() {
    if (busy.current || !deck || !selected.length) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const inputs = importInputs(deck, selected, 'set', metadata);
      if (shareId && !await shareInbox('claim', shareId, owner)) throw new Error(unavailable);
      const [record] = await register(inputs, String(inputEpoch.current), shareId);
      if (shareId) {
        await shareInbox('discard', shareId, owner).catch(() => undefined);
      }
      history.replaceState(history.state, '', base);
      setExpiresAt(undefined);
      setDeck(null);
      setSource('');
      setSaved(record.name);
    } catch (e) { setError((e as Error).message); }
    finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function cancel(destination: string) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      if (shareId) await shareInbox('discard', shareId, owner);
      location.assign(destination);
    } catch (e) {
      setError((e as Error).message);
      busy.current = false;
      setSaving(false);
    }
  }

  return <main className="quick-import"><h1>編成の簡易登録</h1>
    {saved ? <section className="panel">
      <p role="status">「{saved}」を登録しました。</p>
      <a href={base}>編成ライブラリを開く</a>
    </section> : <section className="panel" aria-label="簡易登録">
      <fieldset disabled={saving}>
        <legend>編成共有JSON</legend>
        {reading && <p role="status">編成JSONを読み込んでいます…</p>}
        {error && <p role="alert" className="error">{error}</p>}
        {!shareId && <>
          {!deck && <button disabled={reading} onClick={() => void readClipboard()}>クリップボードから読み込む</button>}
          <details open={!deck}>
            <summary>JSONを貼り付ける</summary>
            <label>デッキビルダー v4 JSON<textarea value={source} spellCheck={false} onChange={event => {
              ++inputEpoch.current;
              setReading(false);
              setSource(event.target.value);
              setDeck(null);
              setError('');
            }} /></label>
            <button disabled={!source.trim() || reading} onClick={() => load(source)}>編成を読み込む</button>
          </details>
        </>}
        {deck && <>
          <p role="status">{deck.fleets.length}艦隊を読み込みました。</p>
          {deck.fleets.length > 1 && <fieldset><legend>保存する艦隊</legend>
            <div className="fleet-choices">{deck.fleets.map(fleet => <label key={fleet.key}>
              <input type="checkbox" checked={selected.includes(fleet.key)} onChange={e => setSelected(
                e.target.checked ? [...selected, fleet.key] : selected.filter(key => key !== fleet.key),
              )} />第{fleet.key.slice(1)}艦隊
            </label>)}</div>
          </fieldset>}
          <ul className="quick-fleets">{deck.fleets.filter(fleet => selected.includes(fleet.key)).map(fleet => <li key={fleet.key}>
            <strong>第{fleet.key.slice(1)}艦隊</strong>
            <span>{fleet.ships.map(ship => shipName(ship.id)).join('・') || '艦娘の指定はありません。'}</span>
          </li>)}</ul>
          {deck.warnings.map(warning => <p className="notice" key={warning}>{warning}</p>)}
          {!!selected.length && <p>編成名　<strong>{name}</strong></p>}
          {!!recent.length && <div>
            <h2>最近使用したラベル</h2>
            <div className="label-chips">{recent.map(label => {
              const active = labels.some(value => sameLabel(label, value));
              return <button className={active ? 'chip' : 'chip secondary'} key={`${label.kind}:${label.key}`}
                aria-pressed={active} onClick={() => setLabels(active
                  ? labels.filter(value => !sameLabel(value, label))
                  : normalizeLabels([...labels, label]))}>{labelName(label)}</button>;
            })}</div>
          </div>}
          <MetadataForm labelsOnly value={metadata} onChange={value => setLabels(value.labels)} />
        </>}
        <div className="actions">
          <button disabled={!deck || !selected.length || reading} onClick={() => void save()}>ライブラリに保存</button>
          {shareId && !deck && !reading && <button className="secondary" onClick={() => void cancel(quickImportUrl)}>共有を取り消して貼り付ける</button>}
          <button className="secondary" onClick={() => void cancel(base)}>取り消してライブラリへ</button>
        </div>
      </fieldset>
      {saving && <p role="status">処理中…</p>}
    </section>}
  </main>;
}

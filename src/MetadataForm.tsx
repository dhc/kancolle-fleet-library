import { useRef, useState } from 'react';
import { sameLabel, type FleetInput, type Label } from './library';
import { labelName } from './purposes';
import { PurposePicker } from './PurposePicker';
import { recentLabels } from './registration';
export type Metadata = Omit<FleetInput, 'deck'>;
export const tabs = [
  ['map', '海域'],
  ['quest', '任務'],
  ['expedition', '遠征'],
] as const;
export function Memo({ text }: { text: string }) {
  return (
    <p className="memo">
      {text.split(/(https?:\/\/[^\s<>"。、！？「」『』（）]+)/gi).map((part, i) => {
        if (i % 2 === 0) return part;
        const url = part.replace(/[.,!?:]+$/, '');
        if (!URL.canParse(url)) return part;
        return (
          <span key={i}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              {url}
            </a>
            {part.slice(url.length)}
          </span>
        );
      })}
    </p>
  );
}
export function MetadataForm({
  value,
  onChange,
  owner,
  nameLabel = '編成名',
}: {
  value: Metadata;
  onChange: (value: Metadata) => void;
  owner: string;
  nameLabel?: string;
}) {
  const [kind, setKind] = useState<(typeof tabs)[number][0]>('map');
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Label[]>([]);
  const recent = recentLabels(owner)
    .filter((l) => l.kind !== 'custom' && !value.labels.some((v) => sameLabel(l, v)))
    .slice(0, 4);
  function toggle(labels: Label[], l: Label) {
    return labels.some((v) => sameLabel(l, v))
      ? labels.filter((v) => !sameLabel(v, l))
      : labels.length < 100
        ? [...labels, l]
        : labels;
  }
  function chips(labels: Label[], update: (ls: Label[]) => void) {
    return (
      <div className="label-chips">
        {labels
          .filter((l) => l.kind !== 'custom')
          .map((l) => (
            <button className={'chip ' + l.kind} key={l.kind + l.key} onClick={() => update(toggle(labels, l))}>
              {labelName(l)} ×
            </button>
          ))}
        {labels.length >= 100 && <small>ラベルは100件までです。</small>}
      </div>
    );
  }
  const apply = (labels: Label[]) => onChange({ ...value, labels });
  return (
    <div className="metadata">
      <label>
        {nameLabel}
        <input
          aria-label={nameLabel}
          value={value.name}
          maxLength={200}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </label>
      <div aria-label="付与ラベル">
        <div className="line">
          <b>ラベル</b>
          <button
            className="link"
            onClick={() => {
              setDraft(value.labels);
              dialog.current?.showModal();
            }}
          >
            ＋ 追加
          </button>
        </div>
        {chips(value.labels, apply)}
        {!!recent.length && (
          <>
            <small>最近使ったラベル</small>
            <div className="label-chips">
              {recent.map((l) => (
                <button key={l.kind + l.key} className="chip secondary" onClick={() => apply(toggle(value.labels, l))}>
                  ＋ {labelName(l)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <label>
        メモ
        <textarea
          aria-label="メモ"
          placeholder="メモやURLを入力（任意）"
          rows={4}
          maxLength={20000}
          value={value.memo}
          onChange={(e) => onChange({ ...value, memo: e.target.value })}
        />
      </label>
      <dialog ref={dialog} aria-label="ラベルを選択">
        <div className="line">
          <h2>ラベルを選択</h2>
          <button className="link" onClick={() => dialog.current?.close()}>
            キャンセル
          </button>
        </div>
        {chips(draft, setDraft)}
        <div className="tabs">
          {tabs.map(([k, n]) => (
            <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>
              {n}
            </button>
          ))}
        </div>
        <PurposePicker key={kind} kind={kind} checked={draft} onSelect={(l) => setDraft(toggle(draft, l))} />
        <div className="dock">
          <button
            onClick={() => {
              apply(draft);
              dialog.current?.close();
            }}
          >
            {draft.filter((l) => l.kind !== 'custom').length}件を反映
          </button>
        </div>
      </dialog>
    </div>
  );
}

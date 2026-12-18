import { exportOriginal, exportSelected, type Deck, type FleetKey, type ShipView } from './deck';
import { findShip, itemName, shipName } from './master';

function Ship({ ship }: { ship: ShipView }) {
  const known = findShip(ship.id);
  const count = Math.max(
    known?.slots ?? 0,
    ...ship.items.filter((i) => i.position !== 'ix').map((i) => Number(i.position.slice(1))),
  );
  const positions = Array.from({ length: count }, (_, i) => `i${i + 1}`);
  if (ship.items.some((i) => i.position === 'ix')) positions.push('ix');
  const ambiguous = ship.items.some(
    (i) => i.position !== 'ix' && (!known || Number(i.position.slice(1)) > known.slots),
  );
  return (
    <article className="ship">
      <div className="ship-heading">
        <span className="position">{ship.position}</span>
        <h3>{shipName(ship.id)}</h3>
        <span>Lv {ship.level ?? '未指定'}</span>
      </div>
      <p className="stats">
        艦ID {ship.id ?? '未指定'} · 運 {ship.luck ?? '未指定'} · HP {ship.hp ?? '未指定'} · 対潜 {ship.asw ?? '未指定'}
      </p>
      {ambiguous && (
        <p className="notice">通常枠外または枠数不明の装備があります。補強増設とは断定せず、元の位置を保持します。</p>
      )}
      {positions.length ? (
        <ol className="items">
          {positions.map((position) => {
            const item = ship.items.find((i) => i.position === position);
            return (
              <li key={position}>
                <span className="slot">{position === 'ix' ? 'ix 増設' : position}</span>
                <span>{item ? itemName(item.id) : '未指定'}</span>
                {item && !!item.id && (
                  <small>
                    ★{item.improvement} / 熟練 {item.proficiency ?? '未指定'}
                    <br />
                    装備ID {item.id}
                  </small>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="muted">装備の指定はありません。</p>
      )}
    </article>
  );
}
export function DeckPreview({ deck }: { deck: Deck }) {
  return (
    <>
      {deck.warnings.map((w) => (
        <p className="notice" key={w}>
          {w}
        </p>
      ))}
      {deck.fleets.map((f) => (
        <section className="fleet" key={f.key} aria-label={`第${f.key.slice(1)}艦隊`}>
          <h3 className="fleet-title">
            第{f.key.slice(1)}艦隊 <small>{f.key}</small>
          </h3>
          <div className="ships">
            {Array.from({ length: Math.max(0, ...f.ships.map((s) => Number(s.position.slice(1)))) }, (_, i) => {
              const position = `s${i + 1}`;
              const ship = f.ships.find((s) => s.position === position);
              return ship ? (
                <Ship key={position} ship={ship} />
              ) : (
                <div className="empty-slot" key={position}>
                  {position} · 未指定の艦位置
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
export function ImportPanel({
  deck,
  selected,
  select,
}: {
  deck: Deck;
  selected: FleetKey[];
  select: (keys: FleetKey[]) => void;
}) {
  let output = '';
  let outputError = '';
  if (deck) {
    try {
      output = exportSelected(deck, selected);
    } catch (e) {
      outputError = (e as Error).message;
    }
  }
  function download(content: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      {deck.warnings.map((w) => (
        <p key={w} className="notice">
          {w}
        </p>
      ))}
      {deck.fleets.map((f) => (
        <div key={f.key} className="choice">
          {deck.fleets.length > 1 && (
            <input
              type="checkbox"
              aria-label={'第' + f.key.slice(1) + '艦隊'}
              checked={selected.includes(f.key)}
              onChange={(e) => select(e.target.checked ? [...selected, f.key] : selected.filter((k) => k !== f.key))}
            />
          )}
          <details>
            <summary>
              第{f.key.slice(1)}艦隊　{f.ships.filter((s) => s.id).length}隻
              <small>
                {f.ships
                  .filter((s) => s.id)
                  .map((s) => shipName(s.id))
                  .join('・') || '艦娘の指定なし'}
              </small>
            </summary>
            <DeckPreview deck={{ ...deck, warnings: [], fleets: [f] }} />
          </details>
        </div>
      ))}
      {outputError && (
        <p role="alert" className="notice">
          {outputError}
        </p>
      )}
      <details>
        <summary>JSONを確認・出力</summary>
        <div className="actions">
          <button disabled={!output} onClick={() => download(output, 'selected-deck-v4.json')}>
            選択艦隊をダウンロード
          </button>
          <button className="secondary" onClick={() => download(exportOriginal(deck), 'original-deck-v4.json')}>
            原本全体をダウンロード
          </button>
        </div>
        {output && (
          <details>
            <summary>選択艦隊の出力JSONを見る</summary>
            <textarea aria-label="出力JSON" value={output} readOnly />
          </details>
        )}
      </details>
    </>
  );
}

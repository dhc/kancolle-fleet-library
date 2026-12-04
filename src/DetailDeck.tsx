import type { Deck, ShipView } from './deck';
import { findShip, itemName, master, shipName } from './master';

function ShipRow({ ship }: { ship: ShipView }) {
  const known = findShip(ship.id);
  const count = Math.max(known?.slots ?? 0, ...ship.items.filter(i => i.position !== 'ix').map(i => Number(i.position.slice(1))));
  const positions = Array.from({ length: count }, (_, i) => `i${i + 1}`);
  if (ship.items.some(i => i.position === 'ix')) positions.push('ix');
  const ambiguous = ship.items.some(i => i.position !== 'ix' && (!known || Number(i.position.slice(1)) > known.slots));
  return <article className="detail-ship" aria-label={`${ship.position} ${shipName(ship.id)}`}>
    <div className="detail-ship-info">
      <div className="detail-identity"><span className="detail-ship-type">{master.shipTypes.find(t => t.id === known?.typeId)?.name ?? '艦種不明'}</span><h3>{shipName(ship.id)}</h3></div>
      <p className="detail-level"><span>Lv {ship.level ?? '—'}</span><span>HP {ship.hp ?? '—'}</span></p>
      <dl className="detail-stats">{[['速力', undefined], ['対潜', ship.asw], ['運', ship.luck]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl>
    </div>
    <div className="detail-equipment">
      {positions.length ? <ol aria-label={`${ship.position} 装備一覧`}>{positions.map(position => {
        const item = ship.items.find(i => i.position === position);
        return <li key={position} className={position === 'ix' ? 'extra-slot' : ''}>
          <span className="detail-slot">{position === 'ix' ? '増設 ix' : position}</span>
          <div className="detail-item-content"><span className="detail-item-name">{item ? itemName(item.id) : '—'}</span>{!!item?.id && <span className="detail-item-values">{item.improvement > 0 && <b>★{item.improvement}</b>}{item.proficiency !== undefined && <span>熟練 {item.proficiency}</span>}</span>}</div>
        </li>;
      })}</ol> : <p className="detail-empty">装備の指定はありません。</p>}
    </div>
    {ambiguous && <p className="detail-slot-note">通常枠外・枠数不明の装備は元の位置で表示しています。補強増設とは断定しません。</p>}
  </article>;
}

export function DetailDeck({ deck }: { deck: Deck }) {
  return <div className="detail-deck">{deck.warnings.map(w => <p className="notice" key={w}>{w}</p>)}{deck.fleets.map(f => <section className="detail-fleet" key={f.key} aria-label={`第${f.key.slice(1)}艦隊`}>
    <h3 className="detail-fleet-title">第{f.key.slice(1)}艦隊 <small>{f.key} · {f.ships.filter(s => s.id).length}隻</small></h3>
    <div className="detail-ships">{Array.from({ length: Math.max(0, ...f.ships.map(s => Number(s.position.slice(1)))) }, (_, i) => {
      const position = `s${i + 1}`; const ship = f.ships.find(s => s.position === position);
      return ship ? <ShipRow key={position} ship={ship} /> : <div className="detail-empty" key={position}>{position} · 未指定の艦位置</div>;
    })}</div>
  </section>)}</div>;
}

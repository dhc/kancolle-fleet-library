import data from './data/master.json';

export const master = data;
const ships = new Map(data.ships.map(s => [s.id, s]));
const equipment = new Map(data.equipment.map(i => [i.id, i]));
export const findShip = (id: number | undefined) => id === undefined ? undefined : ships.get(id);
export const shipName = (id: number | undefined) => !id ? '空き枠' : ships.get(id)?.name ?? `不明な艦娘 ID: ${id}`;
export const itemName = (id: number | undefined) => !id ? '空き枠' : equipment.get(id)?.name ?? `不明な装備 ID: ${id}`;

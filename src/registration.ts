import { useRef } from 'react';
import type { Deck, FleetKey } from './deck';
import { newRecord, normalizeLabels, type FleetInput, type FleetRecord, type FleetRepository, type Label } from './library';
import { shipName } from './master';

export function importName(deck: Deck, selected?: FleetKey[], context?: Label) {
  if (context) return `${context.name}の編成`;
  const flagship = deck.fleets.filter(f => !selected || selected.includes(f.key)).flatMap(f => f.ships).find(s => s.id);
  return `${shipName(flagship?.id)}の編成`;
}

const recentKey = (owner: string) => `fleet-library.recent-labels:${import.meta.env.BASE_URL}:${owner}`;
export function recentLabels(owner: string): Label[] {
  try { return normalizeLabels(JSON.parse(localStorage.getItem(recentKey(owner)) ?? '[]')).slice(0, 12); }
  catch { return []; }
}

export function useRegistration(repository: FleetRepository, owner: string) {
  const pending = useRef<{ fingerprint: string; records: FleetRecord[] } | null>(null);
  return async (inputs: FleetInput[], attempt: string, shareId?: string) => {
    const fingerprint = `${attempt}:${JSON.stringify(inputs)}`;
    if (pending.current?.fingerprint !== fingerprint) {
      pending.current = {
        fingerprint,
        records: inputs.map(input => {
          const record = newRecord(input);
          return shareId ? { ...record, id: shareId } : record;
        }),
      };
    }
    const writes = pending.current.records.map(record => ({ record, expectedRevision: null }));
    let created: FleetRecord[];
    try { created = await repository.putMany(writes); }
    catch (error) {
      if (!shareId) throw error;
      // The insert may have committed before the response was lost, or another tab won.
      const existing = await repository.list().catch(() => []);
      const match = existing.find(record => record.id === shareId);
      if (!match) throw error;
      created = [match];
    }
    try {
      const labels = created.flatMap(record => record.labels);
      if (labels.length) {
        const unique = new Map<string, Label>();
        for (const label of [...labels, ...recentLabels(owner)]) {
          const key = `${label.kind}:${label.key}`;
          if (!unique.has(key)) unique.set(key, label);
        }
        localStorage.setItem(recentKey(owner), JSON.stringify([...unique.values()].slice(0, 12)));
      }
    } catch { /* Saving a fleet does not depend on optional history. */ }
    pending.current = null;
    return created;
  };
}

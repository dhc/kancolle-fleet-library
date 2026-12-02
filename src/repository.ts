import { validateRecord, type FleetRecord, type FleetRepository, type Write } from './library';
export const LOCAL_DB = 'kancolle-fleet-library-local-v1';
export class IndexedDbFleetRepository implements FleetRepository {
  constructor(private factory: IDBFactory | undefined = globalThis.indexedDB, private database = LOCAL_DB) {}
  private open(): Promise<IDBDatabase> {
    if (!this.factory) return Promise.reject(new Error('この環境ではIndexedDB保存を利用できません。対応ブラウザと保存設定を確認してください。'));
    const factory = this.factory;
    return new Promise((resolve, reject) => {
      const request = factory.open(this.database, 1);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore('fleets', { keyPath: 'id' });
      request.onerror = () => reject(new Error('ローカル保存領域を開けません。ブラウザの保存設定を確認してください。'));
      request.onblocked = () => { blocked = true; reject(new Error('保存領域が別画面で使用中です。ほかのタブを閉じて再試行してください。')); };
      request.onsuccess = () => { if (blocked) { request.result.close(); return; } request.result.onversionchange = () => request.result.close(); resolve(request.result); };
    });
  }
  async list(): Promise<FleetRecord[]> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('fleets', 'readonly');
      const request = tx.objectStore('fleets').getAll();
      tx.oncomplete = () => { db.close(); try { resolve(request.result.map(validateRecord)); } catch { reject(new Error('保存データの形式を確認できません。既存データは変更していません。')); } };
      tx.onabort = () => { db.close(); reject(new Error('ローカルデータを読み込めませんでした。')); };
    });
  }
  async putMany(writes: Write[]): Promise<FleetRecord[]> {
    if (new Set(writes.map(w => w.record.id)).size !== writes.length) throw new Error('保存対象が重複しています。');
    writes.forEach(w => validateRecord(w.record));
    await this.mutate(writes.map(w => ({ id: w.record.id, expected: w.expectedRevision, record: w.record })));
    return writes.map(w => structuredClone(w.record));
  }
  async remove(id: string, expectedRevision: number): Promise<void> { await this.mutate([{ id, expected: expectedRevision }]); }
  private async mutate(changes: { id: string; expected: number | null; record?: FleetRecord }[]) {
    const db = await this.open();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction('fleets', 'readwrite'); const store = tx.objectStore('fleets');
      let error = 'ローカル保存に失敗しました。容量やブラウザの設定を確認し、入力を残したまま再試行してください。';
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(new Error(error)); };
      for (const change of changes) {
        const request = store.get(change.id);
        request.onsuccess = () => {
          try {
            const existing = request.result === undefined ? undefined : validateRecord(request.result);
            if ((existing?.revision ?? null) !== change.expected) throw new Error('別の画面で編成が更新・削除されています。入力を控えてから一覧を再読み込みしてください。');
            if (change.record) {
              if (change.record.revision !== (existing?.revision ?? 0) + 1) throw new Error('保存する版番号が不正です。');
              store.put(change.record);
            } else store.delete(change.id);
          } catch (e) { error = e instanceof Error && !(e instanceof DOMException) ? e.message : error; tx.abort(); }
        };
      }
    });
  }
}

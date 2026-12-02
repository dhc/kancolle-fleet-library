import { useMemo, useState } from 'react';
import { createBackup, MAX_BACKUP_BYTES, parseBackup, restorePlan, type RestoreMode } from './backup';
import type { FleetRecord, FleetRepository } from './library';
import { IndexedDbFleetRepository } from './repository';
export function BackupPanel({ repository, cloud, locked, onChanged }: { repository: FleetRepository; cloud: boolean; locked: boolean; onChanged: () => Promise<void> }) {
  const [incoming, setIncoming] = useState<FleetRecord[] | null>(null); const [existing, setExisting] = useState<FleetRecord[]>([]);
  const [mode, setMode] = useState<RestoreMode>('skip'); const [migration, setMigration] = useState(false); const [error, setError] = useState(''); const [status, setStatus] = useState(''); const [busy, setBusy] = useState(false);
  const writes = useMemo(() => incoming ? restorePlan(incoming, existing, mode) : [], [incoming, existing, mode]);
  async function action(run: () => Promise<void>) { setBusy(true); setError(''); try { await run(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  async function preview(rows: FleetRecord[], local: boolean) { const current = await repository.list(); setExisting(current); setIncoming(rows); setMigration(local); setMode('skip'); setStatus(''); }
  return <details className="panel backup-panel"><summary>バックアップ・復元{cloud ? '・ローカルデータ移行' : ''}</summary>
    <p>現在の{cloud ? 'ログイン中のクラウド' : 'ローカル'}ライブラリだけが対象です。復元は追加・明示した重複分の置換のみで、全削除は行いません。</p>
    <div className="actions"><button className="secondary" disabled={busy} onClick={() => action(async () => {
      const text = createBackup(await repository.list()); const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'fleet-library-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    })}>全ライブラリをバックアップ</button><label>復元ファイルを選択<input aria-label="復元ファイル" type="file" accept=".json,application/json" disabled={busy || locked} onChange={e => {
      const file = e.target.files?.[0]; e.target.value = ''; if (!file || locked) return;
      setIncoming(null);
      void action(async () => { if (file.size > MAX_BACKUP_BYTES) throw new Error('バックアップは32 MiB以下にしてください。'); const rows = parseBackup(await file.text()); await preview(rows, false); });
    }} /></label>{cloud && <button className="secondary" disabled={busy || locked} onClick={() => action(async () => preview(await new IndexedDbFleetRepository().list(), true))}>IndexedDBからの移行を確認</button>}</div>
    {locked && <p className="muted">復元・移行の前に、編集中の変更を保存または取り消してください。</p>}
    {incoming && <div><p>{migration ? 'ローカルからの移行' : '復元'}: {incoming.length}件、ID重複 {incoming.filter(r => existing.some(e => e.id === r.id)).length}件。{migration && 'ローカルデータは削除しません。'}</p><label>重複時の扱い<select aria-label="重複時の扱い" value={mode} onChange={e => setMode(e.target.value as RestoreMode)}><option value="skip">同じIDはスキップ（既定）</option><option value="copy">すべて別IDの複製として追加</option><option value="replace">同じIDだけ置換（他の編成は残す）</option></select></label><button disabled={busy || locked || !incoming.length} onClick={() => action(async () => {
      if (!confirm(`${cloud ? '現在ログイン中のクラウド' : 'ローカル'}に${writes.length}件を${mode === 'replace' ? '追加・重複置換' : '追加'}します。実行しますか？`)) return;
      await repository.putMany(writes); setIncoming(null); setStatus(`${writes.length}件を保存しました。${migration ? 'ローカルデータは残しています。' : ''}`); await onChanged();
    })}>{migration ? 'クラウドへ明示的に移行する' : '確認して復元する'}</button></div>}
    {busy && <p role="status">処理中…</p>}{error && <p role="alert" className="error">{error}</p>}{status && <p role="status">{status}</p>}
  </details>;
}

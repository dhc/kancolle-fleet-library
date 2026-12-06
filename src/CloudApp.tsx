import { useMemo, useState, useSyncExternalStore } from 'react';
import App from './App';
import QuickImport, { QuickImportGuest } from './QuickImport';
import { IndexedDbFleetRepository } from './repository';
import { readQuickRoute, rememberQuickForLogin, shareInbox } from './pwa';
import { createCloud, SupabaseFleetRepository, type CloudAuth } from './cloud';

const route = readQuickRoute();
const localRepository = new IndexedDbFleetRepository();
let auth: CloudAuth | null = null; let configError = '';
try { auth = createCloud(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY); } catch (e) { configError = (e as Error).message; }
function ConnectedApp({ auth }: { auth: CloudAuth }) {
  const state = useSyncExternalStore(auth.subscribe, auth.snapshot);
  const [localGeneration, setLocalGeneration] = useState<number | null>(null); const [error, setError] = useState(''); const [dirty, setDirty] = useState(false);
  const local = localGeneration === state.generation;
  const user = state.session?.user;
  const repository = useMemo(() => user ? new SupabaseFleetRepository(auth.client, user.id, auth.fence) : null, [auth, user?.id, state.generation]);
  const [busy, setBusy] = useState(false);
  async function action(run: () => Promise<void>) { if (busy) return; setBusy(true); try { setError(''); await run(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }
  const leave = () => !dirty || confirm('保存していない入力・変更を破棄してアカウント操作を続けますか？');
  if (!state.ready) return <main><p role="status">認証状態を確認しています…</p></main>;
  function logout(userId: string) {
    if (!leave()) return;
    void action(async () => {
      setLocalGeneration(null);
      const discard = route.quick && route.shareId
        ? shareInbox('discard', route.shareId, userId).catch(() => undefined)
        : undefined;
      await Promise.all([auth.logout(), discard]);
    });
  }
  function login() {
    if (!leave()) return;
    void action(async () => {
      rememberQuickForLogin(route.quick, route.shareId);
      try { await auth.login(); }
      catch (e) { rememberQuickForLogin(false); throw e; }
    });
  }
  const sessionKey = `cloud:${user?.id}:${state.generation}`;
  let content;
  if (route.quick) {
    content = user && repository
      ? <QuickImport key={sessionKey} repository={repository} owner={user.id} shareId={route.shareId} shareError={route.shareError} />
      : <QuickImportGuest shareId={route.shareId} />;
  } else if (user && repository) {
    content = <App key={sessionKey} repository={repository} owner={user.id} cloud onDirty={setDirty} />;
  } else if (local) {
    content = <App key={`local:${state.generation}`} onDirty={setDirty} />;
  } else {
    content = <main><h1>艦これ編成ライブラリ</h1>
      <p>Googleでログインしてクラウドライブラリを開きます。端末内の既存データは自動で送信・削除しません。</p>
      <p>ログアウト・アカウント切替では画面の編成と下書きを消去します。</p>
    </main>;
  }
  return <>
    <div className="account-bar">
      <span>{user ? `ログイン中: ${user.email ?? user.id}` : '未ログイン'}</span>
      {user
        ? <button disabled={busy} className="secondary" onClick={() => logout(user.id)}>ログアウト</button>
        : <>
          <button disabled={busy} onClick={login}>Googleでログイン</button>
          {!route.quick && <button disabled={busy} className="secondary" onClick={() => {
            if (leave()) setLocalGeneration(local ? null : state.generation);
          }}>{local ? 'ローカル試作を閉じる' : 'この端末のローカル試作を開く'}</button>}
        </>}
    </div>
    {(error || state.error) && <p role="alert" className="error">{error || state.error}</p>}
    {content}
  </>;
}
export default function CloudApp() {
  if (configError) return <main><p role="alert">{configError}</p></main>;
  if (auth) return <ConnectedApp auth={auth} />;
  return <>
    <p className="config-note">クラウド未設定: .env.localに公開接続情報を設定するとGoogleログインを利用できます。</p>
    {route.quick
      ? <QuickImport repository={localRepository} owner="local" shareId={route.shareId} shareError={route.shareError} />
      : <App />}
  </>;
}

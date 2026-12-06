const base = import.meta.env.BASE_URL;
export const quickImportUrl = `${base}?action=quick-import`;
const resumeKey = `fleet-library.share-resume:${base}`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function readQuickRoute() {
  const url = new URL(location.href);
  if (url.searchParams.get('action') !== 'quick-import') {
    try {
      const pending = sessionStorage.getItem(resumeKey);
      sessionStorage.removeItem(resumeKey);
      const callback = url.searchParams.has('code') || url.searchParams.has('error')
        || new URLSearchParams(url.hash.slice(1)).has('error');
      if (url.pathname === base && callback && pending && (pending === 'quick' || uuid.test(pending))) {
        url.searchParams.set('action', 'quick-import');
        if (pending !== 'quick') url.searchParams.set('share', pending);
        history.replaceState(history.state, '', url);
      }
    } catch { /* Browser storage is optional. */ }
  }
  const share = url.searchParams.get('share');
  return {
    quick: url.searchParams.get('action') === 'quick-import',
    shareId: share && uuid.test(share) ? share : undefined,
    shareError: url.searchParams.has('share-error') || (!!share && !uuid.test(share)),
  };
}

export function rememberQuickForLogin(quick: boolean, id?: string) {
  try {
    if (quick) sessionStorage.setItem(resumeKey, id ?? 'quick');
    else sessionStorage.removeItem(resumeKey);
  } catch { /* OAuth can still proceed with storage disabled. */ }
}

export type SharedDraft = { source: string; expiresAt: number };

export async function shareInbox(operation: 'claim' | 'discard' | 'purge', id?: string, owner?: string): Promise<SharedDraft | null> {
  if (!navigator.serviceWorker) throw new Error('共有データを利用できません。');
  const registration = await navigator.serviceWorker.getRegistration(base);
  const worker = registration?.active;
  if (!worker) throw new Error('共有データを利用できません。');
  const channel = new MessageChannel();
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('共有データを開けません。貼り付けで読み込んでください。'));
      const timeout = window.setTimeout(fail, 5000);
      channel.port1.onmessage = event => {
        clearTimeout(timeout);
        if (event.data.error) fail();
        else resolve(event.data.value);
      };
      worker.postMessage({ operation, id, owner }, [channel.port2]);
    });
  } finally {
    channel.port1.close();
  }
}

export function registerServiceWorker() {
  if (import.meta.env.PROD && navigator.serviceWorker) {
    void navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
      .then(() => shareInbox('purge')).catch(() => undefined);
  }
}

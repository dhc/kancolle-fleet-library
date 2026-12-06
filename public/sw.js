const app = new URL(self.registration.scope);
const target = new URL('share-target', app);
const maxBytes = 1024 * 1024;
const lifetime = 15 * 60 * 1000;
const maxPending = 8;

// All normal requests use the browser's network path. This worker has no Cache Storage.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(Promise.all([
  self.clients.claim(),
  inbox('purge').catch(() => undefined),
])));

async function inbox(operation, { id, owner, source } = {}) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open(`fleet-library.share:${app.pathname}`, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('drafts', { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('drafts', 'readwrite');
      const drafts = transaction.objectStore('drafts');
      const request = drafts.getAll();
      let result = null;
      request.onsuccess = () => {
        const now = Date.now();
        const active = request.result.filter(row => {
          if (row.expiresAt > now) return true;
          drafts.delete(row.id);
          return false;
        });
        const row = active.find(entry => entry.id === id);
        if (operation === 'create' && active.length < maxPending) {
          drafts.add({ id, source, owner: null, expiresAt: now + lifetime });
          result = true;
        }
        if (operation === 'claim' && owner && row && (row.owner === null || row.owner === owner)) {
          row.owner = owner;
          drafts.put(row);
          result = { source: row.source, expiresAt: row.expiresAt };
        }
        if (operation === 'discard' && row && (row.owner === null || row.owner === owner)) {
          drafts.delete(id);
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

async function receiveShare(request) {
  const redirect = new URL('?action=quick-import', app);
  try {
    const length = await request.clone().blob().then(body => body.size);
    if (length > maxBytes + 65536) throw new Error('size');
    const data = await request.formData();
    const files = data.getAll('deck').filter(file => file instanceof File && file.size);
    if (files.length > 1 || files[0]?.size > maxBytes) throw new Error('file');
    const source = files.length ? await files[0].text() : data.get('text');
    if (typeof source !== 'string' || !source.trim() || new Blob([source]).size > maxBytes) throw new Error('text');
    const id = crypto.randomUUID();
    if (!await inbox('create', { id, source })) throw new Error('inbox');
    redirect.searchParams.set('share', id);
  } catch {
    redirect.searchParams.set('share-error', '1');
  }
  return Response.redirect(redirect, 303);
}

self.addEventListener('fetch', event => {
  if (event.request.method === 'POST' && event.request.url === target.href) {
    event.respondWith(receiveShare(event.request));
  }
});

self.addEventListener('message', event => {
  const { operation, id, owner } = event.data ?? {};
  if (!event.ports[0] || !event.source?.url?.startsWith(app.href)) return;
  if (!['claim', 'discard', 'purge'].includes(operation)) return;
  event.waitUntil(inbox(operation, { id, owner }).then(
    value => event.ports[0].postMessage({ value }),
    () => event.ports[0].postMessage({ error: true }),
  ));
});

import { APP } from './app.js';

// A thin promise layer over IndexedDB. Rows, documents and drafts live apart so
// that the worlds screen can be drawn without opening a single document.

const STORES = { list: 'id', documents: 'id', drafts: 'id', meta: 'key' };
let opening = null;

function open() {
  opening ||= new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') throw new Error('This browser does not allow saving here.');
    const request = indexedDB.open(APP.db, 1);
    request.onupgradeneeded = () => {
      for (const [name, keyPath] of Object.entries(STORES)) request.result.createObjectStore(name, { keyPath });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => { opening = null; };
      // A later version of the app in another tab must be able to upgrade.
      db.onversionchange = () => { db.close(); forget(); };
      db.onclose = forget;
      resolve(db);
    };
  }).catch((error) => { opening = null; throw error; });
  return opening;
}

const settled = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/**
 * Run `work` in one transaction: everything it writes is kept, or nothing is.
 * It may only await the calls it is given, or the transaction closes under it.
 */
export async function transact(names, mode, work) {
  const db = await open();
  const tx = db.transaction(names, mode);
  const finished = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('The save was interrupted.'));
  });
  finished.catch(() => { /* Reported below; a failure inside `work` comes first. */ });
  const stores = Object.fromEntries(names.map((name) => {
    const store = tx.objectStore(name);
    return [name, {
      get: (key) => settled(store.get(key)),
      all: () => settled(store.getAll()),
      put: (value) => settled(store.put(value)),
      add: (value) => settled(store.add(value)),
      remove: (key) => settled(store.delete(key))
    }];
  }));
  let result;
  try { result = await work(stores); } catch (error) {
    try { tx.abort(); } catch { /* It has already stopped. */ }
    throw error;
  }
  await finished;
  return result;
}

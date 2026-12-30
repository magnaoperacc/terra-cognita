import { documentToSave, getState, onDocumentEdit, openDocument, set } from '../store.js';
import { APP, isLocked, localStore } from './app.js';
import { askToKeep, cleanName, createWorld, describeDoc, newId, onLibraryChange, readEarth, readWorld, renameWorld, saveEarth, saveWorld } from './library.js';

// ---------------------------------------------------------------------------
// The world that is open, and saving it. An edit is written shortly after it is
// made. A save that finds a newer version stops and says so; it never overwrites.
// ---------------------------------------------------------------------------

const DELAY = 400;
const UNSAVED = 'idg-unsaved:';

let open = null;      // { id, revision, json, earth, pending: { json, saveId } | null }
let timer = null;
let running = null;

const text = () => JSON.stringify(documentToSave());
const setStatus = (saveStatus) => { if (getState().saveStatus !== saveStatus) set({ saveStatus }); };
const stopped = () => ['changed', 'deleted'].includes(getState().saveStatus);
const forget = (id) => { try { localStore().removeItem(UNSAVED + id); } catch { /* Nothing was stored. */ } };

function begin(target) {
  clearTimeout(timer); timer = null;
  open = target;
  // What came off the disk may be tidied on the way in. That is not an edit.
  open.json = text();
}

export async function openWorld(id) {
  const found = await readWorld(id);
  if (!found?.doc) return found;
  openDocument(found.doc, { world: { id, name: found.row.name } });
  begin({ id, revision: found.row.revision, earth: false, pending: null });
  return found;
}

/** A world that gets its card with its first change, so that backing out leaves nothing behind. */
export function openFresh({ name, doc = {}, unsaved = false }) {
  const id = newId();
  openDocument(doc, { world: { id, name } });
  begin({ id, revision: 0, earth: false, fresh: true, pending: null });
  if (unsaved) open.json = '';
  return id;
}

export async function openEarth() {
  let doc = {};
  try { doc = await readEarth() || {}; } catch { /* Start from a plain globe. */ }
  openDocument(doc, { destination: 'explore' });
  begin({ id: 'earth', revision: 0, earth: true, pending: null });
}

/** Leave whatever is open. Resolves to false if it could not be saved. */
export async function closeWorld() {
  const saved = await saveNow();
  if (saved) open = null;
  return saved;
}
/** Leave without saving, once the person has said so. */
export function abandonWorld() { clearTimeout(timer); timer = null; if (open) forget(open.id); open = null; }

onDocumentEdit((edited) => {
  if (!open || getState().viewOnly) return;
  if (edited && getState().saveStatus === 'saved') setStatus('saving');
  clearTimeout(timer);
  timer = setTimeout(saveNow, DELAY);
});

export async function saveNow() {
  clearTimeout(timer); timer = null;
  while (running) await running;
  if (!open || getState().viewOnly) return true;
  const json = text();
  if (json === open.json) {
    if (!stopped()) setStatus('saved');
    return true;
  }
  if (stopped()) return false;
  running = write(open, json).finally(() => { running = null; });
  return running;
}

async function write(target, json) {
  setStatus('saving');
  if (target.pending?.json !== json) target.pending = { json, saveId: newId() };
  const { saveId } = target.pending;
  try {
    if (target.earth) await saveEarth(json);
    else if (target.fresh) {
      const row = await createWorld({ id: target.id, name: getState().world?.name, doc: JSON.parse(json) });
      target.fresh = false; target.revision = row.revision;
      askToKeep();
    } else {
      const about = describeDoc(getState());
      const result = await saveWorld(target.id, json, { revision: target.revision, saveId, about });
      if (!result.ok) { if (open === target) setStatus(result.reason); return false; }
      target.revision = result.row.revision;
      askToKeep();
    }
  } catch {
    // A full disk, or a browser that does not allow saving. The next edit tries again.
    if (open === target) setStatus('error');
    return false;
  }
  target.json = json; target.pending = null;
  forget(target.id);
  if (open === target) {
    if (text() !== json) { clearTimeout(timer); timer = setTimeout(saveNow, DELAY); }
    else if (!stopped()) setStatus('saved');
  }
  return true;
}

/**
 * A page that is closing may not live long enough for the database, so the last
 * edit is also set down where writing is immediate. `rescueUnsaved` picks it up.
 */
function onLeavingPage() {
  if (!open || getState().viewOnly || stopped()) return;
  const json = text();
  if (json === open.json) return;
  if (!open.fresh) {
    const after = open.pending && open.pending.json !== json ? open.pending.saveId : null;
    const saveId = open.pending?.json === json ? open.pending.saveId : newId();
    try { localStore().setItem(UNSAVED + open.id, JSON.stringify({ revision: open.revision, after, saveId, json })); } catch { /* Too large; the database write below may still land. */ }
    if (!running) open.pending = { json, saveId };
  }
  saveNow();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') onLeavingPage(); });
if (typeof window !== 'undefined') window.addEventListener('pagehide', onLeavingPage);

/** Finish saves that a closing page did not. Work is never dropped for a newer save. */
export async function rescueUnsaved() {
  const storage = localStore();
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key) => key?.startsWith(UNSAVED));
  for (const key of keys) {
    const id = key.slice(UNSAVED.length);
    try {
      const { revision, after, saveId, json } = JSON.parse(storage.getItem(key));
      if (id === 'earth') { await saveEarth(json); storage.removeItem(key); continue; }
      let result = await saveWorld(id, json, { revision, saveId });
      if (!result.ok && result.reason === 'changed') {
        const { row, doc } = await readWorld(id);
        if (after && row.saveId === after) result = await saveWorld(id, json, { revision: row.revision, saveId });
        else if (doc && JSON.stringify(doc) !== json) await createWorld({ name: `${row.name} (unsaved changes)`, doc: JSON.parse(json) });
      }
      storage.removeItem(key);
    } catch (error) {
      if (error instanceof SyntaxError) storage.removeItem(key);
      /* Otherwise the database refused; it stays for the next visit. */
    }
  }
}

// --- the same world open somewhere else ------------------------------------------
onLibraryChange((message) => {
  if (!open || message.id !== open.id) return;
  if (message.type === 'renamed' && message.name) set({ world: { id: open.id, name: message.name } });
  if (!message.elsewhere) return;
  if (message.type === 'deleted') setStatus('deleted');
  else if (message.type === 'restored' && getState().saveStatus === 'deleted') { setStatus('saved'); saveNow(); }
  else if (message.type === 'saved' && message.revision > open.revision && message.saveId !== open.pending?.saveId) setStatus('changed');
});

export async function renameOpenWorld(name) {
  if (!open || open.earth || !cleanName(name)) return;
  if (open.fresh) { set({ world: { id: open.id, name: cleanName(name) } }); open.json = ''; await saveNow(); }
  else await renameWorld(open.id, name);
}

export const loadNewer = () => openWorld(open.id);

/** Make what is on screen a world of its own: a shared map, an Earth view, or this side of a conflict. */
export async function keepAsWorld(name) {
  const doc = { ...documentToSave(), destination: 'create', atlas: null };
  if (doc.shareMeta) { const { title, ...rest } = doc.shareMeta; doc.shareMeta = Object.values(rest).some(Boolean) ? rest : null; }
  const row = await createWorld({ name, doc });
  abandonWorld();
  return row;
}
export const conflictName = () => `${getState().world?.name || `Untitled ${APP.noun}`} (my copy)`;

export const isOpen = () => !!open && !isLocked();

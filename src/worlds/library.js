import { sanitizePayload } from '../share.js';
import { APP } from './app.js';
import { transact } from './db.js';

// ---------------------------------------------------------------------------
// Everything saved in this browser. A world is a row in the list, a document,
// and perhaps a draft. Every save names the revision it started from, so a copy
// open in another tab can never be overwritten without anyone noticing.
// ---------------------------------------------------------------------------

export const DELETED_DAYS = 30;
export const DAY = 86400000;
const EARTH = 'earth';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** 132 random bits, so an id cannot be guessed. */
export const newId = () => [...crypto.getRandomValues(new Uint8Array(22))].map((byte) => ALPHABET[byte & 63]).join('');

export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
const untitled = `Untitled ${APP.noun}`;

/** What a card says about a document. */
export function describeDoc(doc) {
  const polities = doc?.alteraWorld?.polities?.length || 0;
  return { kind: doc?.alteraWorld ? 'imported' : 'today', polities };
}

// --- telling this tab and the others -----------------------------------------
const listeners = new Set();
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(APP.db);
channel?.unref?.();
const tell = (message) => listeners.forEach((fn) => fn(message));
if (channel) channel.onmessage = (event) => tell({ ...event.data, elsewhere: true });
function announce(message) {
  tell(message);
  try { channel?.postMessage(message); } catch { /* The version check still protects the data. */ }
}
export function onLibraryChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// --- the list ------------------------------------------------------------------
const byNewest = (a, b) => b.updatedAt - a.updatedAt;
const rows = () => transact(['list'], 'readonly', ({ list }) => list.all());
export const listWorlds = async () => (await rows()).filter((row) => !row.deletedAt).sort(byNewest);
export const listDeleted = async () => (await rows()).filter((row) => row.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt);

/** The saved text as it is, for downloading a document that will not open. */
export const readText = (id) => transact(['documents'], 'readonly', async ({ documents }) => (await documents.get(id))?.json ?? null);

/** Null when there is no such world, or it was deleted. A draft has no document yet. */
export async function readWorld(id) {
  const [row, saved] = await transact(['list', 'documents'], 'readonly',
    ({ list, documents }) => Promise.all([list.get(id), documents.get(id)]));
  if (!row || row.deletedAt) return null;
  return { row, doc: saved ? sanitizePayload(JSON.parse(saved.json)) : null };
}

const newRow = ({ id, name, now, ...rest }) => ({
  id, name: cleanName(name) || untitled, polities: 0, revision: 1, saveId: null,
  createdAt: now, updatedAt: now, deletedAt: null, hasDraft: false, preview: null, previewRevision: 0, ...rest
});

export async function createWorld({ id = newId(), name, doc, now = Date.now() }) {
  const row = newRow({ id, name, now, ...describeDoc(doc) });
  const json = JSON.stringify(doc);
  await transact(['list', 'documents'], 'readwrite', async ({ list, documents }) => {
    await list.add(row);
    await documents.put({ id, json });
  });
  announce({ type: 'created', id });
  return row;
}

/**
 * Save over the revision the caller started from. `saveId` names this attempt,
 * so repeating one that did land counts as the same save, not as a conflict.
 */
export async function saveWorld(id, json, { revision, saveId = newId(), about, name, endDraft = false, now = Date.now() }) {
  const result = await transact(['list', 'documents', 'drafts'], 'readwrite', async ({ list, documents, drafts }) => {
    const row = await list.get(id);
    if (!row || row.deletedAt) return { ok: false, reason: 'deleted' };
    if (row.saveId === saveId) return { ok: true, row };
    if (row.revision !== revision) return { ok: false, reason: 'changed' };
    const next = { ...row, ...(about || describeDoc(JSON.parse(json))), name: cleanName(name) || row.name,
      revision: row.revision + 1, saveId, updatedAt: now, hasDraft: endDraft ? false : row.hasDraft };
    await documents.put({ id, json });
    await list.put(next);
    if (endDraft) await drafts.remove(id);
    return { ok: true, row: next };
  });
  if (result.ok) announce({ type: 'saved', id, revision: result.row.revision, saveId });
  return result;
}

async function changeRow(id, type, change) {
  const next = await transact(['list'], 'readwrite', async ({ list }) => {
    const row = await list.get(id);
    const changed = row && change(row);
    if (!changed) return row || null;
    await list.put(changed);
    return changed;
  });
  announce({ type, id, name: next?.name });
  return next;
}

/** The name lives in the list, so renaming never conflicts with an open copy. */
export const renameWorld = (id, name) => changeRow(id, 'renamed', (row) => (cleanName(name) ? { ...row, name: cleanName(name) } : null));

/** Deleting frees any link later on; restoring brings a world back private. */
export const deleteWorld = (id, now = Date.now()) => changeRow(id, 'deleted', (row) => ({ ...row, deletedAt: now }));
export const restoreWorld = (id) => changeRow(id, 'restored', (row) => ({ ...row, deletedAt: null }));

export async function duplicateWorld(id, now = Date.now()) {
  const copyId = newId();
  const row = await transact(['list', 'documents', 'drafts'], 'readwrite', async ({ list, documents, drafts }) => {
    const [source, saved, draft] = await Promise.all([list.get(id), documents.get(id), drafts.get(id)]);
    if (!source) throw new Error(`That ${APP.noun} is no longer here.`);
    const copy = { ...source, id: copyId, name: cleanName(`${source.name.slice(0, 115)} copy`), revision: 1, saveId: null,
      createdAt: now, updatedAt: now, deletedAt: null, previewRevision: source.previewRevision === source.revision ? 1 : 0 };
    await list.add(copy);
    if (saved) await documents.put({ ...saved, id: copyId });
    if (draft) await drafts.put({ ...draft, id: copyId });
    return copy;
  });
  announce({ type: 'created', id: copyId });
  return row;
}

async function removeWhere(test) {
  const gone = await transact(['list', 'documents', 'drafts'], 'readwrite', async ({ list, documents, drafts }) => {
    const old = (await list.all()).filter(test);
    await Promise.all(old.flatMap(({ id }) => [list.remove(id), documents.remove(id), drafts.remove(id)]));
    return old.map(({ id }) => id);
  });
  if (gone.length) announce({ type: 'removed' });
  return gone;
}
export const purgeDeleted = (now = Date.now()) => removeWhere((row) => row.deletedAt && now - row.deletedAt >= DELETED_DAYS * DAY);
export const removeForGood = (id) => removeWhere((row) => row.id === id && row.deletedAt);

/** Kept out of `updatedAt` and the revision: drawing a card is not an edit. */
export const setPreview = (id, revision, preview) => transact(['list'], 'readwrite', async ({ list }) => {
  const row = await list.get(id);
  if (row) await list.put({ ...row, preview, previewRevision: revision });
});

// --- drafts ----------------------------------------------------------------------
export const readDraft = (id) => transact(['drafts'], 'readonly', async ({ drafts }) => (await drafts.get(id))?.draft ?? null);

export async function createDraftWorld({ name, draft, now = Date.now() }) {
  const row = newRow({ id: newId(), name, now, kind: 'draft', hasDraft: true });
  await transact(['list', 'drafts'], 'readwrite', async ({ list, drafts }) => {
    await list.add(row);
    await drafts.put({ id: row.id, draft });
  });
  announce({ type: 'created', id: row.id });
  return row;
}

/** False when the world is gone, or this import was already finished in another tab. */
export async function writeDraft(id, draft, { importing = false, name, now = Date.now() } = {}) {
  const kept = await transact(['list', 'drafts'], 'readwrite', async ({ list, drafts }) => {
    const row = await list.get(id);
    if (!row || row.deletedAt || (importing && row.kind !== 'draft')) return false;
    await drafts.put({ id, draft });
    await list.put({ ...row, name: cleanName(name) || row.name, hasDraft: true, updatedAt: now });
    return true;
  });
  if (kept) announce({ type: 'draft', id });
  return kept;
}

export async function removeDraft(id) {
  await transact(['list', 'drafts'], 'readwrite', async ({ list, drafts }) => {
    await drafts.remove(id);
    const row = await list.get(id);
    if (row?.hasDraft) await list.put({ ...row, hasDraft: false });
  });
  announce({ type: 'draft', id });
}

// --- present-day Earth, which is a place to look around rather than a world ------
export async function readEarth() {
  const text = await readText(EARTH);
  return text ? sanitizePayload(JSON.parse(text)) : null;
}
export const saveEarth = (json) => transact(['documents'], 'readwrite', ({ documents }) => documents.put({ id: EARTH, json }));

// --- small settings ----------------------------------------------------------------
export const readMeta = (key) => transact(['meta'], 'readonly', async ({ meta }) => (await meta.get(key))?.value ?? null);
export const writeMeta = (key, value) => transact(['meta'], 'readwrite', ({ meta }) => meta.put({ key, value }));

/** Move one old project: its worlds and the note that it was moved, or neither. */
export async function addMoved(key, worlds, now) {
  const added = await transact(['list', 'documents', 'meta'], 'readwrite', async ({ list, documents, meta }) => {
    if (await meta.get(`moved:${key}`)) return false;
    for (const { id, name, doc, updatedAt } of worlds) {
      await list.put({ ...newRow({ id, name, now, ...describeDoc(doc) }), updatedAt: updatedAt || now });
      await documents.put({ id, json: JSON.stringify(doc) });
    }
    await meta.put({ key: `moved:${key}`, value: now });
    return true;
  });
  if (added) announce({ type: 'created' });
  return added;
}

/** Browsers may clear a site's storage when space is short, unless asked not to. */
export function askToKeep() {
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* Not offered here. */ }
}

import { sanitizePayload } from '../share.js';
import { destinationFor, hasUserContent, sceneSlice, SCENE_KEYS } from '../workspace.js';
import { APP } from './app.js';
import { addMoved, DAY, newId, readText } from './library.js';

// ---------------------------------------------------------------------------
// Projects were save slots in localStorage, and one could hold an imported map,
// Studio data, an Earth view and leftovers from History at the same time. Each
// becomes a world of its own. Nothing old is removed until 30 days after every
// project has been moved and read back.
// ---------------------------------------------------------------------------

const INDEX = 'idg-projects', ACTIVE = 'idg-active-project', PROJECT = 'idg-project:', LEGACY = 'idg-state';
const THEME = 'idg-theme', DONE = 'idg-moved';
const UNTITLED = 'Untitled project';

/** One old project, or a project file saved by an older version, as separate worlds. */
export function splitProject(raw, name = UNTITLED) {
  const kept = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== null));
  // A link or a file carried its credits as `meta`; the name is the world's own.
  const { title: _title, ...credits } = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
  if (!kept.shareMeta && Object.keys(credits).length) kept.shareMeta = credits;
  const { workspaceScenes = {}, destination, theme, themePreference, onboarded, showAlteraWorld, alteraWorld, retiredHistory, ...rest } = sanitizePayload(kept);
  const shared = Object.fromEntries(Object.entries(rest).filter(([key]) => !SCENE_KEYS.includes(key)));
  const scenes = { ...workspaceScenes, [destinationFor({ ...rest, destination })]: sceneSlice(rest) };
  const titled = name && name !== UNTITLED;
  const make = (suffix, scene) => ({
    suffix,
    name: `${titled ? name : (!suffix && alteraWorld?.name) || scene?.choropleth?.field || `Untitled ${APP.noun}`}${suffix ? ` (${suffix})` : ''}`,
    doc: JSON.parse(JSON.stringify({ ...shared, ...scene, v: 1, atlas: null, selection: null, destination: 'create',
      ...(!suffix && alteraWorld ? { alteraWorld } : {}) }))
  });
  return [
    (alteraWorld || hasUserContent(scenes.create)) && make('', scenes.create),
    hasUserContent(scenes.explore) && make(APP.earth, scenes.explore),
    hasUserContent(scenes.history) && make('History', scenes.history)
  ].filter(Boolean);
}

const read = (storage, key) => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
const report = (done, storage) => (done.dismissed ? [] : done.unreadable.filter(({ key }) => storage.getItem(key) !== null));

export function dismissUnreadable(storage) {
  const done = read(storage, DONE);
  if (done) storage.setItem(DONE, JSON.stringify({ ...done, dismissed: true }));
}

/**
 * Safe to run on every visit, and to be cut off at any point: each project moves
 * in one transaction with a note that it has moved.
 */
export async function migrateProjects(storage, now = Date.now()) {
  const done = read(storage, DONE);
  if (done) {
    if (!done.cleared && now - done.at >= 30 * DAY) {
      const keep = new Set(done.unreadable.map(({ key }) => key));
      for (const key of [INDEX, ACTIVE, ...done.keys]) if (!keep.has(key)) storage.removeItem(key);
      storage.setItem(DONE, JSON.stringify({ ...done, cleared: true }));
    }
    return { moved: 0, unreadable: report(done, storage), failed: false };
  }
  const index = read(storage, INDEX);
  const rows = new Map((Array.isArray(index) ? index : []).filter((row) => row && typeof row.id === 'string').map((row) => [PROJECT + row.id, row]));
  const stored = Array.from({ length: storage.length }, (_, i) => storage.key(i));
  const keys = stored.filter((key) => key?.startsWith(PROJECT) || key === LEGACY);
  if (!keys.length) return { moved: 0, unreadable: [], failed: false };

  const active = read(storage, PROJECT + storage.getItem(ACTIVE)) || read(storage, LEGACY);
  if (!storage.getItem(THEME) && ['light', 'dark'].includes(active?.themePreference)) storage.setItem(THEME, active.themePreference);

  const unreadable = [];
  let moved = 0;
  for (const key of keys) {
    const row = rows.get(key), name = typeof row?.name === 'string' ? row.name : UNTITLED;
    let worlds;
    try {
      const raw = JSON.parse(storage.getItem(key));
      if (!raw || typeof raw !== 'object') throw new Error('empty');
      worlds = splitProject(raw, name).map((world, i) => ({ ...world, id: newId(), updatedAt: (Date.parse(row?.updatedAt) || now) - i }));
    } catch { unreadable.push({ key, name }); continue; }
    try {
      if (!(await addMoved(key, worlds, now))) continue;
      for (const { id, doc } of worlds) if (await readText(id) !== JSON.stringify(doc)) throw new Error('It did not read back.');
      moved += worlds.length;
    } catch (error) {
      // Usually a full disk. The old copies are untouched, and the next visit carries on.
      return { moved, unreadable, failed: error?.message || true };
    }
  }
  storage.setItem(DONE, JSON.stringify({ at: now, keys, unreadable }));
  return { moved, unreadable, failed: false };
}

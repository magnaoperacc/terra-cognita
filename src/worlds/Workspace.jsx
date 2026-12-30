import { useCallback, useEffect, useRef, useState } from 'react';
import App from '../App.jsx';
import { openLockedMap } from '../lockedMap.js';
import NewWorld from '../NewWorld.jsx';
import { loadSavedMap } from '../savedMap.js';
import { applySavedTheme, set } from '../store.js';
import { WorkPanel } from '../ui/panels/WorkPanel.jsx';
import { APP, isExporting, isLocked, localStore } from './app.js';
import { addWorlds, openProjectText, worldsIn } from './files.js';
import { createWorld, listDeleted, listWorlds, onLibraryChange, purgeDeleted, readDraft } from './library.js';
import { migrateProjects } from './migrate.js';
import { currentRoute, go, goQuietly, onRoute, replaceRoute } from './route.js';
import { abandonWorld, closeWorld, conflictName, keepAsWorld, openEarth, openFresh, openWorld, rescueUnsaved } from './session.js';
import { openShared, RETIRED } from './shared.js';
import { downloadOpenWorld } from './WorldBar.jsx';
import { WorldsScreen } from './WorldsScreen.jsx';
import './worlds.css';

function detectWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!context;
  } catch { return false; }
}

// Once for the page, however often the workspace is mounted.
let starting = null;
const start = () => (starting ||= (async () => {
  if (!detectWebGL()) set({ webglOk: false, view: 'map' });
  if (isLocked()) { await openLockedMap(); return {}; }
  try {
    await rescueUnsaved();
    await purgeDeleted();
    const moved = await migrateProjects(localStore());
    applySavedTheme();
    return moved;
  } catch { return {}; /* No storage here. The worlds screen says so. */ }
})());

// An editable link becomes a world once, even if the page asks for it twice.
const accepting = new Map();
const accept = (id, payload) => {
  if (!accepting.has(id)) accepting.set(id, addWorlds(worldsIn({ ...payload, v: 1 }, 'Shared map')).finally(() => accepting.delete(id)));
  return accepting.get(id);
};

/**
 * Everything at `/app`. The address says what to show; this opens it into the
 * store first and mounts a screen for it afterwards, so no screen ever holds
 * one world's leftovers while showing another.
 */
export default function Workspace() {
  const [view, setView] = useState({ screen: 'opening' });
  const [moved, setMoved] = useState({});
  const [leaving, setLeaving] = useState(null);
  const [toast, setToast] = useState(null);
  const at = useRef({ screen: 'list' });
  const turn = useRef(0);
  const toastTimer = useRef(0);

  const say = useCallback((message, action) => {
    clearTimeout(toastTimer.current);
    setToast({ message, action });
    toastTimer.current = setTimeout(() => setToast(null), action ? 8000 : 3500);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const show = useCallback(async (route, extra = {}) => {
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    const put = (next) => { if (current()) { at.current = route; setView({ ...route, ...next, key: `${route.screen}-${route.id || ''}-${mine}` }); } };
    const list = async (notice = '') => {
      route = { screen: 'list' };
      if (notice) replaceRoute(route);
      const empty = await Promise.all([listWorlds(), listDeleted()]).then((all) => !all.flat().length, () => false);
      put({ screen: empty && !notice ? 'new' : 'list', first: empty, notice });
    };
    if (!(await closeWorld())) {
      // Leaving would lose something. Put the address back and ask.
      if (current()) { replaceRoute(at.current); setLeaving(() => () => { abandonWorld(); goQuietly(route); show(route, extra); }); }
      return;
    }
    if (!current()) return;
    applySavedTheme();
    try {
      if (route.screen === 'earth') { await openEarth(); put({}); return; }
      if (route.screen === 'admin') { put({}); return; }
      if (route.screen === 'new') { put(extra); return; }
      if (route.screen === 'old-link') { await list('Could not open that link: it is an old type of link that no longer works. Ask the sender for a new one.'); return; }
      if (route.screen === 'link') {
        const payload = await loadSavedMap(route.id);
        if (!current()) return;
        // A file is being made of it on the server, where it is only looked at.
        if (payload.viewOnly || isExporting()) { put(openShared(payload)); return; }
        const [first] = await accept(route.id, payload);
        if (!current()) return;
        // A reload now opens the world that was made, rather than making another.
        route = { screen: 'world', id: first.id };
        replaceRoute(route);
        await openWorld(first.id);
        put({ message: payload.retiredHistory ? RETIRED : `Saved to your ${APP.plural}.` });
        return;
      }
      if (route.screen === 'world') {
        let found;
        try { found = await openWorld(route.id); } catch (error) {
          await list(`That ${APP.noun} is damaged and could not be opened (${error.message}). You can still download it from its menu.`);
          return;
        }
        if (!found) { await list(`That ${APP.noun} is not in this browser. It may have been deleted, or made on another device.`); return; }
        if (found.doc) put({ row: found.row, ...extra });
        else put({ screen: 'new', draft: await readDraft(route.id), row: found.row });
        return;
      }
      await list();
    } catch (error) {
      if (isExporting()) { put({ problem: error.message }); return; }
      await list(`Could not open that: ${error.message}.`);
    }
  }, []);

  useEffect(() => {
    let live = true;
    if (isLocked()) { start().then(() => ({ screen: 'link', key: 'exported' }), () => ({ screen: 'damaged' })).then((next) => { if (live) setView(next); }); return () => { live = false; }; }
    start().then((result) => { if (live) { setMoved(result); show(currentRoute()); } });
    const stop = onRoute((route) => show(route));
    return () => { live = false; stop(); };
  }, [show]);

  // A world that was only on screen has just been given its card, and so an address.
  useEffect(() => onLibraryChange((message) => {
    if (message.type !== 'created' || message.elsewhere || !message.id || message.id !== at.current.fresh) return;
    at.current = { screen: 'world', id: message.id };
    replaceRoute(at.current);
  }), []);

  const openNow = useCallback((id, extra) => {
    const route = { screen: 'world', id };
    // Making a world is one step, however many screens it took; opening a file from another world is a step back can undo.
    (at.current.screen === 'new' ? replaceRoute : goQuietly)(route);
    return show(route, extra);
  }, [show]);
  /** Straight into a world that has no card yet. */
  const enterFresh = useCallback(async (world, extra = {}) => {
    if (!(await closeWorld())) { setLeaving(() => () => { abandonWorld(); enterFresh(world, extra); }); return; }
    turn.current++;
    const id = openFresh(world);
    at.current = { screen: 'new', fresh: id };
    replaceRoute({ screen: 'new' });
    setView({ screen: 'world', key: `world-${id}`, ...extra });
  }, []);

  const startBlank = useCallback(async () => {
    const name = `Untitled ${APP.noun}`;
    try { await openNow((await createWorld({ name, doc: { v: 1 } })).id); } catch { enterFresh({ name }); }
  }, [openNow, enterFresh]);
  /** A project file always opens as worlds of its own. Resolves to true if it did. */
  const openProject = useCallback(async (text, fileName) => {
    try {
      const [first, ...others] = await openProjectText(text, fileName);
      await openNow(first.id, { message: others.length ? `Opened as ${others.length + 1} ${APP.plural}.` : `Opened “${first.name}”.` });
      return true;
    } catch (error) { say(`Could not open that file: ${error.message}.`); return false; }
  }, [openNow, say]);
  const startFromCSV = useCallback((file) => enterFresh({ name: file.name.replace(/\.[^.]+$/, '') }, { file }), [enterFresh]);
  const openFile = useCallback(async (file) => {
    if (/\.csv$/i.test(file.name)) startFromCSV(file);
    else await openProject(await file.text(), file.name);
  }, [openProject, startFromCSV]);
  const startFromPicture = useCallback((file) => { const route = { screen: 'new' }; goQuietly(route); show(route, { picture: file }); }, [show]);
  const keepCopy = useCallback(async (name) => {
    try { const row = await keepAsWorld(name || conflictName()); go({ screen: 'world', id: row.id }); } catch (error) { say(`Could not save a copy: ${error.message}`); }
  }, [say]);
  const loadNewer = useCallback(() => { abandonWorld(); show(at.current); }, [show]);

  const { screen, key } = view;
  return <>
    {screen === 'opening' && <div className="app worlds-opening" role="status">Opening…</div>}
    {screen === 'damaged' && <main className="error-card" role="alert"><h1>This map could not be opened</h1><p>This map file is damaged. Ask for a new copy.</p></main>}
    {screen === 'list' && <WorldsScreen unreadable={moved.unreadable} moveFailed={!!moved.failed} notice={view.notice} say={say} />}
    {screen === 'new' && <NewWorld key={key} first={view.first} row={view.row} draft={view.draft} picture={view.picture} onBlank={startBlank} onFile={openFile} onFinished={openNow} onUnsaved={(world) => enterFresh({ ...world, unsaved: true })} enterFresh={enterFresh} say={say} />}
    {['world', 'earth', 'link', 'admin'].includes(screen) && <App key={key} file={view.file} message={view.message} problem={view.problem} fellBack={view.fellBack} onProject={openProject} onStartCSV={startFromCSV} onPicture={startFromPicture} onKeepCopy={keepCopy} onLoadNewer={loadNewer} />}
    {leaving && <WorkPanel title="These changes are not saved" className="share-warning" onClose={() => setLeaving(null)}>
      <p>Your last changes to this {APP.noun} could not be saved in this browser. Leaving now loses them.</p>
      <div className="inline-actions">
        <button className="btn primary" onClick={downloadOpenWorld}>Download</button>
        <button className="btn" onClick={() => { const leave = leaving; setLeaving(null); leave(); }}>Leave without saving</button>
        <button className="btn" onClick={() => setLeaving(null)}>Stay</button>
      </div>
    </WorkPanel>}
    {toast && <div className="toast world-toast" role="status">{toast.message}
      {toast.action && <button className="btn" onClick={() => { toast.action.run(); setToast(null); }}>{toast.action.label}</button>}
    </div>}
  </>;
}

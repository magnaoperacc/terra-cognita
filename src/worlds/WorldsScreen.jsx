import { useCallback, useEffect, useRef, useState } from 'react';
import { ResponsiveBrand } from '../site/Brand.jsx';
import { download } from '../ui/common/download.jsx';
import { ThemeSwitch } from '../ui/common/ThemeSwitch.jsx';
import { DISMISS_LEVEL, useDismiss } from '../ui/dismiss.js';
import { sanitizePayload } from '../share.js';
import { APP, localStore } from './app.js';
import { fileSlug, projectText } from './files.js';
import { deleteWorld, duplicateWorld, listDeleted, listWorlds, onLibraryChange, readText, removeForGood, renameWorld, restoreWorld, setPreview, DAY, DELETED_DAYS } from './library.js';
import { dismissUnreadable } from './migrate.js';
import { renderPreview } from './preview.js';
import { go, hashFor } from './route.js';
import { NameField } from './WorldBar.jsx';

const SEARCH_ABOVE = 12;

export function whenEdited(time, now = Date.now()) {
  const minutes = Math.round((now - time) / 60000);
  const words = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return words.format(-minutes, 'minute');
  if (minutes < 60 * 24 && new Date(time).getDate() === new Date(now).getDate()) return words.format(-Math.round(minutes / 60), 'hour');
  const midnight = (value) => new Date(value).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(time)) / DAY);
  if (days < 7) return words.format(-days, 'day');
  return new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(new Date(time).getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
}

const about = (row) => (row.kind === 'draft' ? 'Draft'
  : row.kind === 'imported' ? `${row.polities} ${row.polities === 1 ? 'polity' : 'polities'}`
    // Only worth saying where some maps have borders of their own.
    : APP.pictures ? 'Today’s borders' : '');

function Menu({ label, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null), button = useRef(null);
  const close = () => { setOpen(false); button.current?.focus(); };
  useDismiss(ref, close, { enabled: open, level: DISMISS_LEVEL.popover });
  useEffect(() => { if (open) ref.current?.querySelector('[role=menuitem]')?.focus(); }, [open]);
  const onKeyDown = (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!open || !step) return;
    event.preventDefault();
    const items = [...ref.current.querySelectorAll('[role=menuitem]')];
    items[(items.indexOf(document.activeElement) + step + items.length) % items.length]?.focus();
  };
  return <div className="world-menu" ref={ref} onKeyDown={onKeyDown}>
    <button ref={button} className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen((value) => !value)}>⋯</button>
    {open && <div role="menu" className="world-menu-list" onClick={() => setOpen(false)}>{children}</div>}
  </div>;
}

function Card({ row, say, onDelete }) {
  const [renaming, setRenaming] = useState(false);
  const attempt = (action) => async () => { try { await action(); } catch (error) { say(`That did not work: ${error.message}`); } };
  return <li className="world-card">
    <a className="world-card-open" href={hashFor({ screen: 'world', id: row.id })} aria-label={`Open ${row.name}`}
      onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); go({ screen: 'world', id: row.id }); }}>
      {row.preview ? <img src={row.preview} alt="" /> : <span className="world-card-blank" aria-hidden="true">{row.kind === 'draft' ? '✎' : '◎'}</span>}
    </a>
    <div className="world-card-foot">
      <div className="world-card-text">
        {renaming ? <NameField name={row.name} editing setEditing={setRenaming} onRename={(name) => renameWorld(row.id, name)} />
          : <a className="world-card-name" href={hashFor({ screen: 'world', id: row.id })} tabIndex={-1} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); go({ screen: 'world', id: row.id }); }}>{row.name}</a>}
        <span className="dim small">{[about(row), whenEdited(row.updatedAt)].filter(Boolean).join(' · ')}</span>
        {row.hasDraft && row.kind !== 'draft' && <span className="dim small">Unfinished border edits</span>}
      </div>
      <Menu label={`More for ${row.name}`}>
        <button role="menuitem" onClick={() => setRenaming(true)}>Rename</button>
        <button role="menuitem" onClick={attempt(async () => say(`Made “${(await duplicateWorld(row.id)).name}”.`))}>Duplicate</button>
        {row.kind !== 'draft' && <button role="menuitem" onClick={attempt(() => downloadWorld(row))}>Download</button>}
        <button role="menuitem" onClick={attempt(() => onDelete(row))}>Delete</button>
      </Menu>
    </div>
  </li>;
}

export async function downloadWorld(row) {
  const text = await readText(row.id);
  let file = text;
  // A document that no longer opens is handed over exactly as it was stored.
  try { file = projectText(JSON.parse(text), row.name); } catch { /* Left as it is. */ }
  download(`${fileSlug(row.name)}.json`, file, 'application/json');
}

export function WorldsScreen({ unreadable = [], moveFailed = false, notice = '', say }) {
  const [rows, setRows] = useState(null);
  const [deleted, setDeleted] = useState([]);
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState('');
  const [hidden, setHidden] = useState(false);
  const refresh = useCallback(() => Promise.all([listWorlds(), listDeleted()])
    .then(([kept, gone]) => { setRows(kept); setDeleted(gone); setProblem(''); })
    .catch((error) => { setRows([]); setProblem(error?.message || 'It is turned off.'); }), []);
  useEffect(() => { refresh(); return onLibraryChange(refresh); }, [refresh]);

  // Draw cards that have none, or that changed since, without holding up the page.
  const drawn = useRef(new Set());
  useEffect(() => {
    let live = true;
    const next = (rows || []).find((row) => row.kind !== 'draft' && row.previewRevision !== row.revision && !drawn.current.has(`${row.id}:${row.revision}`));
    if (!next) return undefined;
    const timer = setTimeout(async () => {
      drawn.current.add(`${next.id}:${next.revision}`);
      try {
        const preview = await renderPreview(sanitizePayload(JSON.parse(await readText(next.id))));
        await setPreview(next.id, next.revision, preview);
      } catch { /* The card keeps its plain picture. */ }
      if (live) refresh();
    }, 60);
    return () => { live = false; clearTimeout(timer); };
  }, [rows, refresh]);

  const onDelete = async (row) => {
    await deleteWorld(row.id);
    say(`Deleted “${row.name}”.`, { label: 'Undo', run: () => restoreWorld(row.id) });
  };
  const words = query.trim().toLowerCase();
  const shown = (rows || []).filter((row) => row.name.toLowerCase().includes(words));
  const daysLeft = (row) => Math.max(1, Math.ceil(DELETED_DAYS - (Date.now() - row.deletedAt) / DAY));

  return <div className="app worlds-app">
    <header className="topbar">
      <span className="brand-block"><ResponsiveBrand /></span>
      <div className="topbar-tail">
        <button className="btn" onClick={() => go({ screen: 'earth' })}>{APP.earth}</button>
        <ThemeSwitch />
      </div>
    </header>
    <main className="worlds">
      <div className="worlds-head">
        <h1>Your {APP.plural}</h1>
        {(rows?.length || 0) > SEARCH_ABOVE && <input type="search" aria-label={`Search your ${APP.plural}`} placeholder="Search…" value={query} onChange={(event) => setQuery(event.target.value)} />}
        <button className="btn primary" onClick={() => go({ screen: 'new' })}>+ New {APP.noun}</button>
      </div>
      {notice && <p className="callout" role="alert">{notice}</p>}
      {problem && <p className="callout" role="alert">This browser is not letting {APP.title} save here. You can still make a {APP.noun}, but download it before you leave. ({problem})</p>}
      {moveFailed && <p className="callout" role="alert">Some of your older projects could not be moved here yet, usually because this browser is out of space. They are safe, and {APP.title} will try again next time.</p>}
      {!hidden && unreadable.length > 0 && <div className="callout" role="region" aria-label="Projects that could not be read">
        <p>{unreadable.length === 1 ? 'One older project is damaged and could not be opened.' : `${unreadable.length} older projects are damaged and could not be opened.`} It has not been changed or removed.</p>
        {unreadable.map(({ key, name }) => <button key={key} className="btn" onClick={() => download(`${fileSlug(name)}.json`, localStore().getItem(key) || '', 'application/json')}>Download “{name}”</button>)}
        <button className="btn" onClick={() => { dismissUnreadable(localStore()); setHidden(true); }}>Dismiss</button>
      </div>}
      {rows && <ul className="world-grid">{shown.map((row) => <Card key={row.id} row={row} say={say} onDelete={onDelete} />)}</ul>}
      {rows?.length > 0 && !shown.length && <p className="dim">Nothing is called “{query}”.</p>}
      {rows?.length === 0 && !problem && <p className="dim">You have no {APP.plural} yet.</p>}
      {deleted.length > 0 && <details className="worlds-deleted">
        <summary>Recently deleted ({deleted.length})</summary>
        <ul>{deleted.map((row) => <li key={row.id}>
          <span>{row.name} <span className="dim small">gone for good in {daysLeft(row)} {daysLeft(row) === 1 ? 'day' : 'days'}</span></span>
          <button className="btn" aria-label={`Restore ${row.name}`} onClick={() => restoreWorld(row.id)}>Restore</button>
          <button className="btn" aria-label={`Delete ${row.name} for good`} onClick={() => removeForGood(row.id)}>Delete now</button>
        </li>)}</ul>
      </details>}
      <p className="dim small worlds-where">Saved in this browser only. Download anything you could not bear to lose.</p>
    </main>
  </div>;
}

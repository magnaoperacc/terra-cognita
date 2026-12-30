import { useEffect, useRef, useState } from 'react';
import { documentToSave, getState, useStore } from '../store.js';
import { download } from '../ui/common/download.jsx';
import { APP } from './app.js';
import { fileSlug, projectText } from './files.js';
import { go } from './route.js';
import { renameOpenWorld, saveNow } from './session.js';

const Worlds = APP.plural[0].toUpperCase() + APP.plural.slice(1);

/** Text that becomes a field when clicked. Enter or leaving keeps it, Escape does not. */
export function NameField({ name, onRename, editing, setEditing, className = '' }) {
  const [draft, setDraft] = useState(name);
  const input = useRef(null), button = useRef(null), done = useRef(false);
  useEffect(() => {
    if (!editing) return;
    done.current = false;
    setDraft(name);
    input.current?.focus(); input.current?.select();
  // The name is read as editing begins; a rename elsewhere must not disturb typing.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);
  const finish = (keep) => {
    if (done.current) return;
    done.current = true;
    if (keep && draft.trim() && draft.trim() !== name) onRename(draft);
    setEditing(false);
    // The button is only back after this render.
    setTimeout(() => { if (document.activeElement === document.body) button.current?.focus(); });
  };
  if (!editing) return <button ref={button} className={`world-name ${className}`} title="Rename" aria-label={`${name}. Rename`} onClick={() => setEditing(true)}>{name}</button>;
  return <input ref={input} className={`world-name-input ${className}`} aria-label={`Name of this ${APP.noun}`} value={draft} maxLength={120}
    onChange={(event) => setDraft(event.target.value)}
    onBlur={() => finish(true)}
    onKeyDown={(event) => {
      if (event.nativeEvent.isComposing) return;
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); }
    }} />;
}

const STATUS = { saved: 'Saved ✓', saving: 'Saving…', error: 'Not saved', changed: 'Not saved', deleted: 'Not saved' };

export function BackToWorlds() {
  return <button className="btn world-back" onClick={() => go({ screen: 'list' })} aria-label={`Back to your ${APP.plural}`}><span aria-hidden="true">‹</span> {Worlds}</button>;
}

/** The way back, the one name, and whether it is saved. */
export function WorldBar() {
  const world = useStore((s) => s.world), status = useStore((s) => s.saveStatus);
  const [editing, setEditing] = useState(false);
  return <div className="world-bar">
    <BackToWorlds />
    {world ? <NameField name={world.name} editing={editing} setEditing={setEditing} onRename={(name) => renameOpenWorld(name)} />
      : <strong className="world-name">{APP.earth}</strong>}
    {world && <span className={`world-status ${status}`} role="status" title={status === 'saved' ? 'Saved in this browser' : undefined}>{STATUS[status]}</span>}
  </div>;
}

export function downloadOpenWorld() {
  const name = getState().world?.name || APP.earth;
  download(`${fileSlug(name)}.json`, projectText(documentToSave(), name), 'application/json');
}

/** What to do when saving has stopped. */
export function SaveNotice({ onLoadNewer, onKeepCopy }) {
  const status = useStore((s) => s.saveStatus);
  if (status === 'error') return <div className="save-warning" role="alert">
    <p>This {APP.noun} could not be saved in this browser. Its storage may be full or turned off. Download it to keep your changes.</p>
    <button className="btn primary" onClick={downloadOpenWorld}>Download</button>
    <button className="btn" onClick={saveNow}>Try again</button>
  </div>;
  if (status === 'changed') return <div className="save-warning" role="alert">
    <p>This {APP.noun} changed somewhere else. Nothing has been overwritten.</p>
    <button className="btn primary" onClick={onLoadNewer}>Load the newer version</button>
    <button className="btn" onClick={onKeepCopy}>Keep mine as a copy</button>
  </div>;
  if (status === 'deleted') return <div className="save-warning" role="alert">
    <p>This {APP.noun} was deleted somewhere else.</p>
    <button className="btn primary" onClick={onKeepCopy}>Keep mine as a copy</button>
  </div>;
  return null;
}

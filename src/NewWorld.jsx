import { useRef, useState } from 'react';
import { EXAMPLE_CHOROPLETH, exampleDataset } from './example.js';
import { loadRegions } from './geo.js';
import { ResponsiveBrand } from './site/Brand.jsx';
import { HelpLink } from './ui/common/HelpLink.jsx';
import { ThemeSwitch } from './ui/common/ThemeSwitch.jsx';
import { APP } from './worlds/app.js';
import { createWorld } from './worlds/library.js';
import { go } from './worlds/route.js';
import { BackToWorlds } from './worlds/WorldBar.jsx';

const EXAMPLE_NAME = 'Example: land area';

/** Where every map begins: your own data, a blank map, or an example. */
export default function NewWorld({ first, onBlank, onFile, onFinished, onUnsaved, say }) {
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);

  const open = (file) => {
    if (!file) return;
    if (/\.(csv|json)$/i.test(file.name)) onFile(file);
    else say('Could not open that file: choose a CSV or a project file.');
  };
  const example = async () => {
    setBusy(true);
    try {
      const doc = { v: 1, data: exampleDataset(await loadRegions('countries')), choropleth: EXAMPLE_CHOROPLETH };
      let row;
      try { row = await createWorld({ name: EXAMPLE_NAME, doc }); } catch { onUnsaved({ name: EXAMPLE_NAME, doc }); return; }
      await onFinished(row.id);
    } catch (error) { say(`Could not load the example: ${error.message}.`); setBusy(false); }
  };

  return <div className="app worlds-app">
    <header className="topbar">
      {first ? <span className="brand-block"><ResponsiveBrand /></span> : <div className="world-bar"><BackToWorlds /><strong className="world-name">New {APP.noun}</strong></div>}
      <div className="topbar-tail">
        {first && <button className="btn" onClick={() => go({ screen: 'earth' })}>{APP.earth}</button>}
        <HelpLink className="help-link help-link-top" />
        <ThemeSwitch />
      </div>
    </header>
    <main className="worlds new-map">
      <h1>Make a {APP.noun}</h1>
      <p className="dim">Start with a CSV of countries or provinces and their values. Everything stays in this browser until you share it.</p>
      <div className={`new-map-drop ${dragging ? 'over' : ''}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); open(event.dataTransfer.files[0]); }}>
        <button className="btn primary" onClick={() => input.current?.click()}>Use your own data</button>
        <span className="dim small">Choose or drop a CSV, or a project file you saved earlier.</span>
        <input ref={input} type="file" accept=".json,.csv" hidden onChange={(event) => { const file = event.target.files[0]; event.target.value = ''; open(file); }} />
      </div>
      <div className="new-map-others">
        <button className="btn" onClick={onBlank}>Start blank</button>
        <button className="btn" disabled={busy} onClick={example}>{busy ? 'Loading the example…' : 'Try an example'}</button>
      </div>
      <HelpLink className="help-link help-link-panel">Help and guide</HelpLink>
    </main>
  </div>;
}

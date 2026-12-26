import { ProjectsPanel } from './ProjectsPanel.jsx';
import { useState } from 'react';



import { useStore, clearCurrentData } from '../../store.js';







// --- data import ---------------------------------------------------------------

/**
 * What is currently loaded, and how to unload it.
 *
 * Rows are derived from the data that actually exists rather than from a list
 * of past imports, so a share link or a restored project lists what it carries
 * even though nothing recorded where it came from. `sources` only supplies the
 * label. Deleting goes through the same state the importers write to, so the
 * map, the legend and the switcher all follow.
 */
export function LoadedData({ onDelete }) {
  const { data, timeline, sources, points, derived } = useStore((s) => s);
  const rows = [];
  if (derived.length) rows.push({ id: 'derived', label: 'Calculated data', detail: `${derived.length} calculations` });
  if (points.length) rows.push({ id: 'points', label: 'Point data', detail: `${points.length} points` });
  const regionCount = Object.keys(data || {}).length;
  if (regionCount) {
    const from = sources?.data;
    rows.push({
      id: 'data',
      label: from?.name ? `${from.name} loaded` : 'Data Loaded',
      detail: `${regionCount} ${regionCount === 1 ? 'region' : 'regions'}`
    });
  }
  for (const name of Object.keys(timeline.series || {})) {
    const from = sources?.series?.[name];
    rows.push({
      id: `series:${name}`,
      label: from?.name ? `${from.name} loaded` : 'Data Loaded',
      detail: `${name} · ${timeline.series[name].years.length} years`
    });
  }
  if (!rows.length) return null;

  return (
    <div className="panel-section">
      <h3>Loaded data</h3>
      <button className="btn" onClick={clearCurrentData}>Clear all current data</button>
      <p className="dim small">Removes this project’s values, colors, points, and time series. You can Undo.</p>
      <ul className="loaded-list">
        {rows.map((row) => (
          <li key={row.id} className="loaded-row">
            <span className="loaded-label">
              {row.label}
              <span className="dim small">{row.detail}</span>
            </span>
            <button
              className="icon-btn loaded-delete"
              onClick={() => onDelete(row.id)}
              title={`Remove ${row.label}`}
              aria-label={`Remove ${row.label}`}
            >✕</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DataPanel({
  draft, setDraft, onLoadJSON, onPickCSV, onPickJSON, onExportJSON, onExportCSV,
  onExample, exampleBusy, onDeleteLoaded, jsonError
}) {
  // 'paste' opens the textarea; 'upload' hands straight to the file picker and
  // closes again, because there is nothing further to show once the dialog is
  // up.
  const [mode, setMode] = useState(null);
  const { sources } = useStore(s => s);

  const chooseMode = (next) => {
    if (next === 'upload') { setMode(null); onPickJSON(); return; }
    setMode(next === mode ? null : next);
  };

  return (
    <>
      <ProjectsPanel />
      <div className="panel-actions">
        <div className="json-menu">
          <button className="btn primary" aria-expanded={mode === 'paste'}
            onClick={() => setMode(mode ? null : 'menu')}>
            Paste or upload <span aria-hidden="true">▾</span>
          </button>
          {mode === 'menu' && (
            <div className="json-menu-list" role="group" aria-label="Load JSON">
              <button className="btn" onClick={() => chooseMode('paste')}>Paste CSV / JSON</button>
              <button className="btn" onClick={() => chooseMode('upload')}>Upload</button>
            </div>
          )}
        </div>
        <button className="btn" onClick={onPickCSV}>Upload CSV</button>
        <button className="btn" onClick={onExportJSON}>Download JSON</button>
        <button className="btn" onClick={onExportCSV}>Download CSV</button>
      </div>

      {mode === 'paste' && (
        <div className="json-paste">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)}
            aria-label="CSV or JSON to load"
            aria-invalid={!!jsonError}
            placeholder={'{\n  "USA": { "fields": [{ "k": "GDP", "v": "$27.4T" }] }\n}'} />
          {/* Kept on screen when it fails: the point of pasting is to correct
              it, and clearing the box would throw away the thing being fixed. */}
          {jsonError && <div className="warning small" role="alert">{jsonError}</div>}
          <div className="panel-actions">
            <button className="btn primary" disabled={!draft.trim()}
              onClick={() => { if (onLoadJSON(draft)) setMode(null); }}>Load</button>
            <button className="btn subtle" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </div>
      )}

      <LoadedData onDelete={onDeleteLoaded} />
      <section className="panel-section"><h3>Matching & validation</h3><p className="dim small">CSV uploads are reviewed before import. Check the key column, skipped identifiers and empty observations; missing values remain absent.</p>
        {[sources.data, ...Object.values(sources.series || {})].filter(source => source?.matching).map((source, index) => <details key={index}><summary>{source.name || 'Pasted data'} · {source.matching.matched} matched · {source.matching.missed.length} unmatched</summary><p>{source.matching.years ? `${source.matching.years} observation years.` : 'Region fields matched against the current geography.'}</p><ul>{source.matching.missed.map((key, i) => <li key={i}>{key}</li>)}</ul></details>)}
      </section>

      <div className="panel-section">
        <h3>Example CSVs</h3>
        <div className="dim small">
          Every code the importer accepts, one row per region, with an empty column to fill in.
          Codes are ISO 3166-1 alpha-3 for countries and ISO 3166-2 for subdivisions.
        </div>
        <div className="example-grid">
          <button className="btn" disabled={exampleBusy} onClick={() => onExample('countries', 'codes')}>National codes</button>
          <button className="btn" disabled={exampleBusy} onClick={() => onExample('provinces', 'codes')}>Subnational codes</button>
          <button className="btn" disabled={exampleBusy} onClick={() => onExample('countries', 'timeline')}>National · by year</button>
          <button className="btn" disabled={exampleBusy} onClick={() => onExample('provinces', 'timeline')}>Subnational · by year</button>
        </div>
        {exampleBusy && <div className="dim small">Building the file…</div>}
      </div>
    </>
  );
}

import { useState } from 'react';



import { useStore, set, getState, DEFAULT_RPM } from '../../store.js';


import { regionCodes } from '../../geo.js';
import { isBoxFocus } from '../../focus.js';

import { RegionPicker } from '../common/RegionPicker.jsx';
import { DETAIL_LABEL } from '../overlays/FocusBar.jsx';


/** The same three actions inside Explore, where a focus is first set. */
export function FocusSection({ regions, focus, focused, detail, onFocus, onClearFocus, onRefit, onDraw, drawing }) {
  const [changing, setChanging] = useState(false);
  const drawn = isBoxFocus(focus);

  const drawButton = (
    <button className={`btn ${drawing ? 'active' : ''}`} onClick={() => { setChanging(false); onDraw(); }}
      title="Drag a rectangle on the 2D map; the area applies to the globe too">
      {drawing ? 'Drag on the map…' : 'Draw an area'}
    </button>
  );

  if (drawn) {
    return (
      <div className="panel-section">
        <h3>Area of focus</h3>
        <div className="focus-current">
          <strong>Drawn area</strong>
          <span className="dim small cd-coordinate">{focus.name}</span>
        </div>
        <div className="inline-actions">
          <button className="btn subtle" onClick={onRefit}>Refit view</button>
          {drawButton}
          <button className="btn subtle" onClick={() => { setChanging(false); onClearFocus(); }}>Clear focus</button>
        </div>
        <div className="inline-actions">
          <button className="btn subtle" aria-expanded={changing} onClick={() => setChanging((v) => !v)}>Focus a region instead</button>
        </div>
        {changing && <RegionPicker regions={regions} autoFocus onPick={(r) => { onFocus(r); setChanging(false); }} />}
      </div>
    );
  }
  // Kept but not drawable: the chip over the map says the same thing, and the
  // two must never disagree about whether a focus exists.
  if (focus && !focused) {
    return (
      <div className="panel-section">
        <h3>Area of focus</h3>
        <div className="focus-current">
          <strong>{focus.name || focus.key}</strong>
          <span className="dim small">
            A {DETAIL_LABEL[focus.detail] || 'stored'} area, so it is not drawn at the {DETAIL_LABEL[detail]} level.
          </span>
        </div>
        <div className="inline-actions">
          <button className="btn subtle" aria-expanded={changing} onClick={() => setChanging((v) => !v)}>Change focus</button>
          <button className="btn subtle" onClick={() => { setChanging(false); onClearFocus(); }}>Clear focus</button>
        </div>
        {changing && <RegionPicker regions={regions} autoFocus onPick={(r) => { onFocus(r); setChanging(false); }} />}
      </div>
    );
  }
  return (
    <div className="panel-section">
      <h3>Area of focus</h3>
      {focused ? <>
        <div className="focus-current">
          <strong>{focused.name}</strong>
          <span className="dim small">{regionCodes(focused).join(' · ')}</span>
        </div>
        <div className="inline-actions">
          <button className="btn subtle" onClick={onRefit}>Refit view</button>
          <button className="btn subtle" aria-expanded={changing} onClick={() => setChanging((v) => !v)}>Change focus</button>
          {drawButton}
          <button className="btn subtle" onClick={() => { setChanging(false); onClearFocus(); }}>Clear focus</button>
        </div>
        {changing && <RegionPicker regions={regions} autoFocus onPick={(r) => { onFocus(r); setChanging(false); }} />}
      </> : <>
        <RegionPicker regions={regions} onPick={onFocus} />
        <div className="inline-actions">{drawButton}</div>
        <div className="dim small">
          Highlights one area and dims the geography around it, in both views. Colors, choropleths
          and the timeline are untouched. A drawn area is a longitude/latitude rectangle, so it
          means the same thing on the globe as on the map.
        </div>
      </>}
    </div>
  );
}

// --- explore panel ---------------------------------------------------------------

export function ExplorePanel({ projections, webglOk, regions = [], focus, focused, onFocus, onClearFocus, onRefit, onDraw, drawing, children }) {
  const { view, projection, detail, layers, rotationsPerMinute, destination, viewOnly } = useStore((s) => s);
  return (
    <>
      <div className="panel-section">
        <h3>View</h3>
        <div className="btn-group wide">
          <button className={`btn ${view === 'globe' ? 'active' : ''}`} disabled={!webglOk}
            onClick={() => set({ view: 'globe' })}>3D globe</button>
          <button className={`btn ${view === 'map' ? 'active' : ''}`}
            onClick={() => set({ view: 'map' })}>2D map</button>
        </div>
        {view === 'map' && (
          <label className="control-label">Projection
            <select value={projection} onChange={(e) => set({ projection: e.target.value })}>
              {Object.entries(projections).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
        )}
        {view === 'globe' && (
          <div className="rotate-controls">
            {/* A rate, not a switch: "off" is simply zero, so one control says
                both whether the globe turns and how fast. */}
            <label className="control-label">Rotations per minute
              <input
                type="number" min={0} max={60} step={0.1}
                value={rotationsPerMinute}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  set({ rotationsPerMinute: Number.isFinite(n) ? Math.max(0, Math.min(60, n)) : 0 });
                }}
              />
            </label>
            <div className="dim small" aria-live="polite">
              {rotationsPerMinute > 0
                ? `One turn every ${(60 / rotationsPerMinute).toFixed(0)} seconds.`
                : 'Still. Set a rate above zero to turn the globe.'}
            </div>
            {rotationsPerMinute === 0 && (
              <button className="btn subtle" onClick={() => set({ rotationsPerMinute: DEFAULT_RPM })}>
                Start turning
              </button>
            )}
          </div>
        )}
      </div>

      {children}
      {destination === 'create' && !viewOnly && <div className="panel-section">
        <h3>Detail</h3>
        <div className="btn-group wide">
          <button className={`btn ${detail === 'countries' ? 'active' : ''}`}
            onClick={() => set({ detail: 'countries', selection: null })}>National</button>
          <button className={`btn ${detail === 'provinces' ? 'active' : ''}`}
            onClick={() => set({ detail: 'provinces', selection: null })}>Subnational</button>
        </div>
        <div className="dim small">
          {detail === 'countries' ? '251 countries.' : '4,596 states, provinces, and other first-level subdivisions.'}
        </div>
      </div>}

      <FocusSection
        regions={regions}
        focus={focus}
        focused={focused}
        detail={detail}
        onFocus={onFocus}
        onClearFocus={onClearFocus}
        onRefit={onRefit}
        onDraw={onDraw}
        drawing={drawing}
      />

      <div className="panel-section">
        <h3>Layers</h3>
        {/* One set of layers for both views. The globe has drawn a graticule
            since it had one to draw (see `GlobeView`'s graticule effect); the
            switch was simply never offered there, so the setting could only be
            reached by going to the 2D map and back. It persists with the rest
            of `layers`. */}
        {['rivers', 'lakes', 'graticule'].map((l) => (
          <label className="check" key={l}>
            <input type="checkbox" checked={!!layers[l]}
              onChange={(e) => set({ layers: { ...getState().layers, [l]: e.target.checked } })} />
            {l[0].toUpperCase() + l.slice(1)}
          </label>
        ))}
      </div>
    </>
  );
}

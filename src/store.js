import { normalizeDerived } from './timeline.js';
import { normalizePoints } from './points.js';
import { localStore, isLocked } from './worlds/app.js';
import { useSyncExternalStore } from 'react';
import { DEFAULT_MAP_COLORS } from './palette.js';
import { focusFor, isBoxFocus, normalizeFocus } from './focus.js';
import { normalizeDataset } from './datasets.js';

// ---------------------------------------------------------------------------
// Tiny external store with undo/redo. Only clean, app-owned state is stored;
// renderer-mutated GeoJSON never enters this store. It holds one map at a time
// and never touches storage: `worlds/session.js` opens maps into it and saves them.
// ---------------------------------------------------------------------------

const HISTORY_LIMIT = 100;

function systemTheme() {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const defaults = {
  // The map that is open: { id, name }, or null for a shared link or present-day Earth.
  world: null,
  // 'saved' | 'saving' | 'error' | 'changed' (saved elsewhere) | 'deleted' (elsewhere)
  saveStatus: 'saved',
  destination: 'explore',  // 'explore' is present-day Earth; every world is 'create'
  atlas: null,
  // document (undoable)
  points: [],
  derived: [],
  data: {},            // { [regionKey]: { color, fields: [{k,v}] } }
  // Timeline: one wide CSV of region × year. `values[key][year]` holds the raw
  // cell text; the active year is turned into an ordinary data field and run
  // through the very same choropleth pipeline as hand-entered data.
  // `series` holds every timeline that has been imported, keyed by its name;
  // `label`/`years`/`values` are whichever one is currently displayed. Keeping
  // the active series duplicated at the top level is deliberate: every reader —
  // timeline.js, the exporters, older share links — sees exactly the shape it
  // always saw, and only the switcher knows there is more than one.
  timeline: {
    label: 'Value', years: [], values: {}, series: {},
    secondsPerFrame: 1, lockScale: true, showValues: false, compactValues: true
  },
  choropleth: {
    field: '', kind: null, ramp: 'blues', scale: 'linear',
    min: null, max: null, midpoint: null, reverse: false, categoryColors: {},
    prefixes: {},      // per-field unit shown in front of displayed numbers ($, €, …)
    customColors: { low: '#eef3fb', mid: '', high: '#12508f' }
  },
  // view (not undoable)
  theme: systemTheme(), // resolved theme used by SVG and WebGL
  themePreference: 'system', // 'system' | 'light' | 'dark'
  view: 'globe',       // 'globe' | 'map'
  projection: 'naturalEarth',
  detail: 'countries', // registered political dataset ID
  layers: { rivers: false, lakes: true, graticule: false },
  mapColors: DEFAULT_MAP_COLORS,
  // Rotations per minute, 0 for a still globe. This is exactly the unit
  // OrbitControls' `autoRotateSpeed` is in — 2.0 is one orbit every 30 seconds
  // — so it reaches three.js without conversion.
  rotationsPerMinute: 0,
  selection: null,     // regionKey
  // Area of focus: { key, detail, name }, or null. Unlike `selection` this is
  // part of the saved document — it travels with projects, share links, and
  // exports — because it says what the map is *about*, not what is under the
  // pointer right now.
  focus: null,
  playing: false,
  frameIndex: 0,
  webglOk: true,
  // View-only is a presentation mode, not a security boundary: the data still
  // travels inside the link. It is view state, never persisted, so a visitor
  // who makes an editable copy is not stuck in it on their next visit.
  viewOnly: false,
  // A view-only link may carry its timeline without the controls; like
  // `viewOnly`, this is presentation state and never persisted.
  staticTimeline: false,
  // Where the loaded data came from, for the list in the data panel. Labels
  // only — the rows themselves are derived from the data that actually exists,
  // so a share link with no provenance still lists what it carries.
  sources: { data: null, series: {} },
  shareMeta: null      // { title, description, source, date, author }
};

// The three named speeds this app used before the control became a number.
// Kept only so saved projects and older share links migrate to the rate they
// were actually turning at.
const LEGACY_RPM = { slow: 0.25, normal: 0.6, fast: 1.6 };

/** Rotations per minute, from either the new field or the old boolean pair. */
export function normalizeRotation(saved) {
  if (!saved || typeof saved !== 'object') return 0;
  const direct = Number(saved.rotationsPerMinute);
  if (Number.isFinite(direct)) return Math.max(0, Math.min(60, direct));
  // A stored project predating the numeric control: off means off, and on means
  // whichever of the three speeds it was set to.
  if (!saved.autoRotate) return 0;
  return LEGACY_RPM[saved.rotateSpeed] ?? LEGACY_RPM.normal;
}

/** The rate the control offers when a still globe is switched on. */
export const DEFAULT_RPM = LEGACY_RPM.normal;

/** Accept only a well-formed timeline; anything else falls back to an empty one. */
export function normalizeTimeline(t) {
  const base = defaults.timeline;
  if (!t || typeof t !== 'object') return base;
  const years = Array.isArray(t.years) ? t.years.map(String) : [];
  const values = t.values && typeof t.values === 'object' ? t.values : {};
  const seconds = Number(t.secondsPerFrame);
  const label = typeof t.label === 'string' && t.label.trim() ? t.label : base.label;
  // A project saved before multiple series existed has only the active one;
  // adopt it as the first entry so the switcher has something to show.
  const series = {};
  const source = t.series && typeof t.series === 'object' ? t.series : {};
  for (const [name, entry] of Object.entries(source)) {
    if (!name || !entry || typeof entry !== 'object') continue;
    const entryYears = Array.isArray(entry.years) ? entry.years.map(String) : [];
    if (!entryYears.length) continue;
    series[name] = { years: entryYears, values: entry.values && typeof entry.values === 'object' ? entry.values : {} };
  }
  if (years.length && !series[label]) series[label] = { years, values };
  // Written without the duplicate (see `persist`), so rehydrate the active
  // series from the set it was stored in.
  const active = series[label];
  const activeYears = years.length ? years : (active?.years || []);
  const activeValues = years.length ? values : (active?.values || {});
  return {
    label,
    years: activeYears,
    values: activeYears.length ? activeValues : {},
    series,
    secondsPerFrame: Number.isFinite(seconds) && seconds > 0 ? Math.min(60, seconds) : base.secondsPerFrame,
    lockScale: t.lockScale !== false,
    showValues: t.showValues === true,
    compactValues: t.compactValues !== false,
    // Historical borders, written only when chosen.
    ...(t.borders === true ? { borders: true } : {})
  };
}

/** Swap which imported series is on screen, leaving the rest in place. */
export function activateSeries(timeline, label) {
  const entry = timeline.series?.[label];
  if (!entry) return timeline;
  return { ...timeline, label, years: entry.years, values: entry.values };
}

/** Add or replace one named series and make it the active one. */
export function putSeries(timeline, label, years, values) {
  const series = { ...(timeline.series || {}), [label]: { years, values } };
  return { ...timeline, label, years, values, series };
}

// --- light or dark -----------------------------------------------------------
// The choice belongs to the app, not to a map, so it is stored on its own.
const THEME_KEY = 'idg-theme';
function chosenTheme() {
  let themePreference = 'system';
  try {
    const saved = localStore().getItem(THEME_KEY);
    if (['light', 'dark'].includes(saved)) themePreference = saved;
  } catch { /* Storage may be disabled. */ }
  return { themePreference, theme: themePreference === 'system' ? systemTheme() : themePreference };
}
function rememberTheme(themePreference) {
  if (isLocked()) return;
  try { localStore().setItem(THEME_KEY, themePreference); } catch { /* It lasts for this visit. */ }
}

const isObject = (value) => !!value && typeof value === 'object';

/** A complete, valid state from a saved document, keeping only what this app knows. */
function hydrate(doc) {
  const saved = Object.fromEntries(Object.entries(doc || {}).filter(([key, value]) => Object.hasOwn(defaults, key) && value !== undefined && value !== null));
  const timeline = normalizeTimeline(saved.timeline);
  return {
    ...defaults,
    ...saved,
    data: isObject(saved.data) ? saved.data : {},
    points: normalizePoints(saved.points),
    derived: normalizeDerived(saved.derived),
    timeline,
    choropleth: {
      ...defaults.choropleth,
      ...(saved.choropleth || {}),
      prefixes: isObject(saved.choropleth?.prefixes) ? saved.choropleth.prefixes : {},
      customColors: { ...defaults.choropleth.customColors, ...(saved.choropleth?.customColors || {}) }
    },
    detail: normalizeDataset(saved.detail),
    layers: { ...defaults.layers, ...(saved.layers || {}) },
    mapColors: { ...defaults.mapColors, ...(saved.mapColors || {}) },
    focus: normalizeFocus(saved.focus),
    sources: { data: saved.sources?.data || null, series: isObject(saved.sources?.series) ? saved.sources.series : {} },
    selection: null,
    playing: false,
    frameIndex: Math.max(0, Math.min(timeline.years.length - 1, Number(saved.frameIndex) || 0)),
    viewOnly: false,
    staticTimeline: false,
    shareMeta: isObject(saved.shareMeta) ? saved.shareMeta : null,
    rotationsPerMinute: normalizeRotation(doc)
  };
}

/** Take up the saved choice again: after an older project's was moved, or a shared map's was shown. */
export function applySavedTheme() { state = { ...state, ...chosenTheme() }; listeners.forEach((listener) => listener()); }

let state = { ...defaults, ...(isLocked() ? { viewOnly: true } : chosenTheme()) };
let past = [];
let future = [];
const listeners = new Set();

/** Put a map on screen in place of whatever was there, with a clean undo history. */
export function openDocument(doc, { world = null, destination = 'create' } = {}) {
  const { webglOk } = state;
  state = { ...hydrate(doc), ...chosenTheme(), world, destination, webglOk };
  if (!webglOk) state.view = 'map';
  past = []; future = [];
  listeners.forEach((listener) => listener());
}

/** The part of the state that is saved. */
export function documentToSave() {
  const { webglOk, selection, playing, viewOnly, staticTimeline, world, saveStatus, theme, themePreference, ...clean } = state;
  // The active series is deliberately duplicated in memory — at the top level
  // and inside `series` — so every reader sees the shape it always saw. Stored,
  // the duplicate is pure waste, and `normalizeTimeline` puts it back.
  const { timeline } = clean;
  if (timeline?.series?.[timeline.label]) {
    const { years, values, ...rest } = timeline;
    clean.timeline = rest;
  }
  return { v: 1, ...clean };
}

// None of these change the document, or are worth a save of their own.
const TRANSIENT = ['frameIndex', 'selection', 'playing', 'saveStatus', 'world', 'webglOk', 'theme', 'themePreference'];
let onEdit = null;
/** `worlds/session.js` listens here to know when there is something to save. */
export function onDocumentEdit(fn) { onEdit = fn; }

function emit(patch) {
  if (!patch || Object.keys(patch).some((key) => !TRANSIENT.includes(key))) onEdit?.(!patch);
  listeners.forEach((l) => l());
}

export function getState() { return state; }

export function subscribe(l) { listeners.add(l); return () => listeners.delete(l); }

function docSlice(s) {
  return { data: s.data, timeline: s.timeline, choropleth: s.choropleth, sources: s.sources, focus: s.focus, points: s.points, derived: s.derived, atlas: s.atlas, shareMeta: s.shareMeta };
}

function snapshotLike(s, snapshot) {
  return Object.fromEntries(Object.keys(snapshot).map((key) => [key, s[key]]));
}

/** Update view-level state (no history entry). */
export function set(patch) {
  if (Object.hasOwn(patch, 'themePreference')) rememberTheme(patch.themePreference);
  state = { ...state, ...patch };
  emit(patch);
}

/** Update document state, pushing an undo step. */
export function commit(patch) {
  past.push(docSlice(state));
  if (past.length > HISTORY_LIMIT) past.shift();
  future = [];
  state = { ...state, ...patch };
  emit();
}

// World Bank values are keyed by country, and the detail level is not part of
// the history, so stepping back to an indicator brings its geography with it.
const onOwnGeography = (next) => (next.atlas && next.detail !== 'countries'
  ? { ...next, detail: 'countries', selection: null } : next);

// A view-only visitor has no undo buttons, and the shortcut would step back past
// the shared map itself, leaving an empty one behind the view-only bar.
export function undo() {
  if (state.viewOnly || !past.length) return;
  const snapshot = past.pop();
  future.push(snapshotLike(state, snapshot));
  state = onOwnGeography({ ...state, ...snapshot });
  emit();
}

export function redo() {
  if (state.viewOnly || !future.length) return;
  const snapshot = future.pop();
  past.push(snapshotLike(state, snapshot));
  state = onOwnGeography({ ...state, ...snapshot });
  emit();
}

export function canUndo() { return past.length > 0; }
export function canRedo() { return future.length > 0; }

/** Replace the whole document (share-link load, JSON import). */
export function loadDocument(doc, viewPatch = {}, { snapshotView = true } = {}) {
  const snapshot = docSlice(state);
  if (Object.hasOwn(doc, 'destination')) snapshot.destination = state.destination;
  if (snapshotView) {
    for (const key of ['view', 'detail', 'projection', 'layers', 'mapColors']) {
      if (Object.hasOwn(viewPatch, key)) snapshot[key] = state[key];
    }
  }
  past.push(snapshot);
  if (past.length > HISTORY_LIMIT) past.shift();
  future = [];
  state = { ...state, ...doc, ...viewPatch };
  emit();
}

/** Show someone else's map. It has no world behind it, so nothing on screen is saved. */
export function viewDocument(doc, viewPatch) {
  openDocument({}, { destination: doc.destination });
  loadDocument(doc, { ...viewPatch, viewOnly: true });
  past = [];
}

// Clear only this map's values and styling.
export function clearCurrentData() {
  commit({ data: {}, points: [], derived: [], sources: { data: null, series: {} },
    timeline: structuredClone(defaults.timeline), choropleth: structuredClone(defaults.choropleth) });
  set({ playing: false, frameIndex: 0 });
}

// --- region data helpers ---------------------------------------------------

export function setRegionColor(key, color) {
  const cur = state.data[key] || { fields: [] };
  const data = { ...state.data, [key]: { ...cur, color } };
  if (!color && !(cur.fields || []).length) delete data[key];
  commit({ data });
}

export function clearRegionColor(key) {
  const cur = state.data[key];
  if (!cur?.color) return;
  const data = { ...state.data, [key]: { ...cur } };
  delete data[key].color;
  if (!(data[key].fields || []).length) delete data[key];
  commit({ data });
}

export function setRegionFields(key, fields) {
  const cur = state.data[key] || {};
  const data = { ...state.data, [key]: { ...cur, fields } };
  if (!fields.length && !cur.color) delete data[key];
  commit({ data });
}

// --- area of focus ---------------------------------------------------------
// Set through `set`, not `commit`: like the view, the projection and the detail
// level, the focus is a framing decision rather than a data edit, and it should
// not spend an undo step or land between two edits in the history.

export function setFocus(region, detail) {
  set({ focus: focusFor(region, detail) });
}

/**
 * Close the selected region. In Explore the region's focus was only the trace of
 * selecting it and leaves too; a drawn area was asked for in its own right, and
 * stays until it is cleared.
 */
export function clearSelection() {
  const { destination, focus } = state;
  set({ selection: null, ...(destination === 'explore' && !isBoxFocus(focus) ? { focus: null } : {}) });
}

export function clearFocus() {
  if (!state.focus) return;
  set({ focus: null });
}

export function resetRegion(key) {
  if (!state.data[key]) return;
  const data = { ...state.data };
  delete data[key];
  commit({ data });
}

// --- React hook ------------------------------------------------------------

export function useStore(selector = (s) => s) {
  const snapshot = () => selector(state);
  // The same snapshot serves string rendering, which is how the tests render panels.
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

// --- detail level ----------------------------------------------------------

/**
 * Switch between countries and subdivisions. In Explore a region focus is only
 * the trace of a selection, so it leaves with it; Create keeps a focus that was
 * set on purpose. An indicator has no subdivision values to show.
 */
export function setDetail(detail) {
  const exploring = state.destination === 'explore';
  if (exploring && state.atlas && detail !== 'countries') return;
  const { focus } = state;
  const stale = exploring && focus && !isBoxFocus(focus) && focus.detail !== detail;
  set({ detail, selection: null, ...(stale ? { focus: null } : {}) });
}

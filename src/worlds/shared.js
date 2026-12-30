import { PROJECTIONS } from '../MapView.jsx';
import { normalizeDataset } from '../datasets.js';
import { normalizeFocus } from '../focus.js';
import { sanitizePayload } from '../share.js';
import { getState, normalizeRotation, normalizeTimeline, viewDocument } from '../store.js';
import { clampIndex } from '../timeline.js';
import { destinationFor } from '../workspace.js';

export const RETIRED = 'This map used a workspace that is no longer available. Showing present-day geography.';

/** Put a view-only map on screen exactly as its sender saw it. */
export function openShared(payload) {
  const p = sanitizePayload(payload);
  const timeline = normalizeTimeline(p.timeline);
  const themePreference = ['system', 'light', 'dark'].includes(p.themePreference)
    ? p.themePreference
    : ['light', 'dark'].includes(p.theme) ? p.theme : 'system';
  viewDocument(
    {
      destination: destinationFor(p), atlas: p.atlas || null,
      ...(p.alteraWorld ? { alteraWorld: p.alteraWorld } : {}),
      data: p.data || {}, points: p.points || [], derived: p.derived || [], timeline, sources: p.sources,
      choropleth: { ...getState().choropleth, ...(p.choropleth || {}) }
    },
    {
      projection: PROJECTIONS[p.projection] ? p.projection : 'naturalEarth',
      // The sender's theme shows for this map only; `set` is what remembers one.
      themePreference,
      theme: themePreference === 'system'
        ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : themePreference,
      layers: { rivers: true, lakes: true, graticule: false, ...p.layers },
      mapColors: { water: null, land: null, border: null, ...(p.mapColors || {}) },
      detail: normalizeDataset(p.detail),
      view: p.view === 'map' || !getState().webglOk ? 'map' : 'globe',
      rotationsPerMinute: normalizeRotation(p),
      shareMeta: p.meta && typeof p.meta === 'object' ? p.meta : null,
      // Older payloads carry no focus and decode to none, which is what they
      // have always shown.
      focus: normalizeFocus(p.focus),
      selection: null,
      // The sharer's year, clamped to the timeline that actually arrived.
      // Absent on older links, where it is 0 — their historical behaviour.
      frameIndex: clampIndex(timeline, Number(p.frameIndex) || 0),
      // Playback is never inherited: a link that started animating by itself
      // would ignore the recipient's reduced-motion preference.
      playing: false,
      // A link may hand over the year without the controls.
      staticTimeline: !!p.staticTimeline
    }
  );
  return { message: p.retiredHistory ? RETIRED : '', fellBack: p.view !== 'map' && !getState().webglOk };
}

import { feature } from 'topojson-client';
import { loadData } from '../geo.js';
import { outlineGeometry } from '../mapProjections.js';
import { covered } from './model.js';
import { readOutlines } from './outlines.js';

// ---------------------------------------------------------------------------
// Historical borders for a timeline, one frame a year.
//
// A state keeps the key of the present-day country it is (`FRA`), so imported
// values, manual colors, focus and selection find it as they always do. One
// that no longer exists has a `past:` key, which `formerStates` gives to rows
// that name it.
// ---------------------------------------------------------------------------

const EMPTY = { type: 'MultiLineString', coordinates: [] };

/**
 * d3 takes the inside of a ring to be on a clockwise ring's right, so outer
 * rings are turned clockwise and holes the other way.
 */
export function wind(geometry) {
  const signed = (ring) => ring.reduce((sum, [x, y], i) => { const [px, py] = ring[i ? i - 1 : ring.length - 1]; return sum + px * y - x * py; }, 0);
  for (const rings of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
    rings.forEach((ring, i) => { if ((signed(ring) > 0) === (i === 0)) ring.reverse(); });
  }
  return geometry;
}

/** The part of an outline that is a border rather than a shore. */
function inlandLines(shape, inland) {
  const lines = [];
  for (const ring of shape.arcs.flat()) {
    let line = null;
    for (const arc of ring) {
      if (inland[arc < 0 ? ~arc : arc] === '1') { if (!line) lines.push(line = []); line.push(arc); } else line = null;
    }
  }
  return { type: 'MultiLineString', arcs: lines };
}

export function createBorders({ topology, states, years }) {
  const shapeOf = readOutlines(topology.outlines);
  const decoded = new Map();
  // Consecutive years share most outlines. Handing back the same objects lets
  // both views reuse what they have already drawn.
  const outline = (id) => {
    if (!decoded.has(id)) {
      const shape = shapeOf(id);
      decoded.set(id, {
        feature: { type: 'Feature', properties: {}, geometry: wind(feature(topology, shape).geometry) },
        border: feature(topology, inlandLines(shape, topology.inland)).geometry
      });
    }
    return decoded.get(id);
  };
  const names = new Map();
  const regionsOf = new Map();
  const statesIn = (year, today) => {
    if (!regionsOf.has(year)) regionsOf.set(year, years[year].map((i) => {
      const [key, name, shape, lng, lat] = states[i];
      const now = today.get(key);
      return { key, name: now?.name || name, iso: now?.iso || '', admin: '', point: [lng, lat], ...outline(shape) };
    }));
    return regionsOf.get(year);
  };
  const outlined = new WeakMap();
  const inside = new WeakMap();
  const wrap = (cache, region, border) => {
    if (!cache.has(region)) cache.set(region, { ...region, today: true, border: border() });
    return cache.get(region);
  };

  /**
   * The regions to draw for one year. `landRegions` are present-day countries,
   * and `has(key)` says whether one holds data this year. A country with data
   * but no state of its own then is drawn on the land its figure is about,
   * inside whichever state held it, rather than dropped or spread over the
   * whole of that state. Outside the covered years the borders are today's.
   */
  function frame(year, landRegions, has = () => false) {
    if (!covered(year)) return { year, regions: landRegions.map((r) => wrap(outlined, r, () => outlineGeometry(r.feature.geometry))) };
    if (!names.has(landRegions)) { names.clear(); regionsOf.clear(); names.set(landRegions, new Map(landRegions.map((r) => [r.key, r]))); }
    const list = statesIn(String(Number(year)), names.get(landRegions)), present = new Set(list.map((r) => r.key));
    return { year, regions: [...list, ...landRegions.filter((r) => !present.has(r.key) && has(r.key)).map((r) => wrap(inside, r, () => EMPTY))] };
  }
  return { frame };
}

let loading = null;
export function loadBorders() {
  loading ||= loadData('borders').then(createBorders).catch((error) => { loading = null; throw error; });
  return loading;
}

/** What `frame` asks: does this entry carry a value or a color? */
export const hasData = (data) => (key) => !!data[key] && (!!data[key].color || (data[key].fields || []).some((f) => f.v != null && f.v !== ''));

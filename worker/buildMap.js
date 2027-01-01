import { RAMPS, analyzeFields, buildColorModel, defaultChoropleth, suggestScale } from '../src/choropleth.js';
import { buildMatcher, csvToData, csvToTimeline, isTimelineCSV, parseCSV } from '../src/parsers.js';
import { formerStates, isPast } from '../src/borders/former.js';
import { BORDERS_FROM, BORDERS_TO, bordersAvailable } from '../src/borders/model.js';
import { focusForBox } from '../src/focus.js';
import { PROJECTIONS } from '../src/mapProjections.js';
import { decodeState, encodeState, sanitizePayload } from '../src/share.js';
import { hasTimeline, openingYear, timelineFrame } from '../src/timeline.js';
import { atlasDocument, comparisonInfo, isMeasure } from '../src/worldBank.js';
import { destinationFor, hasUserContent } from '../src/workspace.js';

// Far more than a map can show, and few enough to analyze quickly: the work grows with columns times places.
const MAX_COLUMNS = 300;
// Across every CSV of one request, so that several cannot cost more than one may.
export const MAX_CSV = 1_000_000;

/** The names the app gives the operations of a calculated field. */
export const OPERATIONS = { ratio: 'ratio', difference: 'difference', percent: 'percent', year_over_year: 'yoy' };

/** A problem the AI can fix by changing its request. */
export class MapError extends Error {}

const list = (names, limit = 40) => names.slice(0, limit).join(', ') + (names.length > limit ? ` and ${names.length - limit} more` : '');

/** The smallest longitude/latitude box around several, going the short way round the globe. */
export function surround(boxes) {
  const spans = boxes.map(([west, , east]) => ({ west: ((west % 360) + 360) % 360, width: Math.min(360, east - west) })).sort((a, b) => a.west - b.west);
  let reach = spans[0].west, gap = -1, west = 0, east = 0;
  spans.forEach((span, i) => {
    reach = Math.max(reach, span.west + span.width);
    const next = i + 1 < spans.length ? spans[i + 1].west : spans[0].west + 360;
    if (next - reach > gap) { gap = next - reach; east = reach; west = next; }
  });
  const wrap = (lng) => ((lng + 540) % 360) - 180;
  return { west: wrap(west), east: wrap(east), south: Math.min(...boxes.map((box) => box[1])), north: Math.max(...boxes.map((box) => box[3])) };
}

function boxAround(regions, name) {
  const boxes = regions.map((region) => region.bounds).filter(Boolean);
  if (!boxes.length) return null;
  const box = surround(boxes);
  // Room for the coast, which tenth-of-a-degree bounds would clip.
  let west = box.west - 0.5, east = box.east + 0.5;
  // Alaska's last islands lie past the date line. Following them would split the
  // frame between both edges of the flat map, so a small overhang is cut off.
  if (west > east) {
    const before = 180 - west, after = east + 180;
    if (before * 4 < after) west = -180;
    else if (after * 4 < before) east = 179.9;
  }
  return { kind: 'box', west, east, south: Math.max(-90, box.south - 0.5), north: Math.min(90, box.north + 0.5), name };
}

/** Former states by name. `list` is what scripts/mcp-data.mjs writes. */
export function formerIndex(list) {
  const keyOf = formerStates(list.map(({ key, names }) => [key, ...names])), byKey = new Map(list.map((state) => [state.key, state]));
  return { keyOf, byKey, find: (name) => byKey.get(keyOf(name)) || null };
}
/** The years a former state is drawn. The source leaves some out, such as Czechoslovakia from 1969 to 1990. */
export const drawnIn = ({ years }) => years.map(([from, to]) => (from === to ? from : `${from} to ${to}`)).join(', ');
const lifetime = (state) => `${state.names[0]} (drawn ${drawnIn(state)})`;

/**
 * Draws each year of a timeline with the borders of that year, or stops. The app
 * offers this for country timelines of one's own, so a World Bank map leaves Explore
 * for it, exactly as "Save as a map" does.
 */
function setBorders(state, wanted) {
  state.timeline = { ...state.timeline, borders: !!wanted };
  if (!wanted) return;
  if (state.detail !== 'countries') throw new MapError('historical_borders works with countries, not with subdivisions.');
  if (!hasTimeline(state.timeline)) throw new MapError('historical_borders needs years. Use a yearly csv, such as "Population,1980,2000" then "USSR,265,", or a World Bank or UN measure.');
  if (!bordersAvailable(state.timeline, state.detail)) throw new MapError(`historical_borders covers ${BORDERS_FROM} to ${BORDERS_TO}, and this map has no year in that range. For earlier years, make a map with create_history_map.`);
  if (state.destination === 'explore') {
    if (['chart', 'maps'].includes(state.atlas?.mode)) throw new MapError('historical_borders works on one map. Use comparison "calculate", or leave out compare_with.');
    state.destination = 'create'; state.atlas = null;
  }
}

/** Countries unless the names fit subdivisions better. */
async function chooseDetail(ids, wanted, loadRegions) {
  const score = async (detail) => {
    const regions = await loadRegions(detail), match = buildMatcher(regions, ids);
    return { detail, regions, hits: ids.filter((id) => match(id)).length };
  };
  if (wanted) return score(wanted);
  const countries = await score('countries');
  if (countries.hits === ids.length) return countries;
  const provinces = await score('provinces');
  return provinces.hits > countries.hits ? provinces : countries;
}

function readRows(csv, name = 'The CSV') {
  const rows = parseCSV(csv);
  if (rows.length < 2) throw new MapError(`${name} needs a header row and at least one data row.`);
  if (rows[0].length > MAX_COLUMNS) throw new MapError(`${name} has ${rows[0].length} columns. The most is ${MAX_COLUMNS}, so leave out the ones the map does not need.`);
  return rows;
}

function readPoints(csv, name) {
  readRows(csv, name);
  const { points, matched, missed } = csvToData(csv, []);
  if (!points) throw new MapError(`${name} needs latitude and longitude columns.`);
  if (!matched) throw new MapError('No row had a valid latitude and longitude.');
  return { points, missed };
}

/** Further yearly measures for the same places, which the viewer can switch between. */
function addTimelines(found, csvs, former) {
  if (!found.series) throw new MapError('more_csv adds yearly measures to a yearly csv. Put years in the header of csv too, or put plain columns in csv itself.');
  const taken = new Set([found.series.label].filter(Boolean));
  return csvs.map((csv, i) => {
    const name = `more_csv number ${i + 1}`;
    readRows(csv, name);
    if (!isTimelineCSV(csv)) throw new MapError(`${name} needs at least two years in its header.`);
    const { label, years, values, matched, missed, former: gone } = csvToTimeline(csv, found.regions, found.detail === 'countries' ? former.keyOf : undefined);
    if (!matched && !gone.length) throw new MapError(`No place name was recognized in ${name}.`);
    if (label === 'Value' || taken.has(label)) throw new MapError(`Name the measure of ${name} in its first header cell, different from the others.`);
    taken.add(label);
    return { label, years, values, matched, missed, former: gone };
  });
}

async function fromCSV(spec, loadRegions, former) {
  const rows = readRows(spec.csv);
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const points = header.some((h) => /^lat(itude)?$/.test(h)) && header.some((h) => /^(lng|lon|longitude)$/.test(h));
  const ids = rows.slice(1).map((row) => (row[0] || '').trim()).filter(Boolean);
  const seen = new Set(), repeated = [...new Set(ids.filter((id) => seen.has(id) || !seen.add(id)))];
  if (!points && repeated.length) {
    throw new MapError(`Each place needs one row, but these repeat: ${list(repeated, 10)}. For several years, put one column per year instead: Population,2020,2021 then USA,331,332.`);
  }
  if (points) {
    const { points: placed, missed } = readPoints(spec.csv, 'The CSV');
    return { detail: spec.detail || 'countries', regions: await loadRegions(spec.detail || 'countries'), points: placed, missed, count: placed.length, noun: 'points' };
  }
  // Former states are on no present-day map, so they must not make a list look like subdivisions.
  const today = ids.filter((id) => !former.keyOf(id));
  const { detail, regions } = await chooseDetail(today.length ? today : ids, spec.detail || (today.length ? undefined : 'countries'), loadRegions);
  const timed = isTimelineCSV(spec.csv);
  const parsed = timed ? csvToTimeline(spec.csv, regions, detail === 'countries' ? former.keyOf : undefined) : csvToData(spec.csv, regions);
  const gone = parsed.former || [], place = (name) => former.keyOf(name);
  if (!parsed.matched && !(gone.length && spec.historical_borders)) {
    if (ids.some(place)) throw new MapError(`These are former states, which only a timeline can show: ${list(ids.filter(place), 10)}. Use one column per year and set historical_borders to true.`);
    throw new MapError(`No place name was recognized (${list(ids, 10)}). Check them with find_regions.`);
  }
  const keys = Object.keys(timed ? parsed.values : parsed.patch);
  // Two spellings of one place would silently overwrite each other.
  if (keys.length < parsed.matched + gone.length) throw new MapError('Two rows name the same place in different ways. Keep one row per place.');
  const found = { detail, regions, missed: parsed.missed, count: parsed.matched, former: gone, noun: detail === 'provinces' ? 'subdivisions' : 'countries', keys };
  if (!timed) return { ...found, data: parsed.patch };
  const { label, years, values } = parsed;
  return { ...found, series: { label, years, values } };
}

/** A measure cut down to the years a map needs. */
function trim({ source, ...series }, years) {
  const values = {}, notes = {};
  for (const [key, byYear] of Object.entries(series.values)) {
    const kept = years.filter((year) => byYear[year] != null);
    if (!kept.length) continue;
    values[key] = Object.fromEntries(kept.map((year) => [year, byYear[year]]));
    const noted = kept.filter((year) => source.notes?.[key]?.[year]);
    if (noted.length) notes[key] = Object.fromEntries(noted.map((year) => [year, source.notes[key][year]]));
  }
  return { label: series.label, years, values, source: { ...source, notes, years } };
}

const credit = (source) => `${(source.source || 'World Bank: World Development Indicators').replace(': ', ', ')} (${source.code}), retrieved ${source.retrievedAt.slice(0, 10)}. ${source.license}`;

async function fromMeasure(spec, loadRegions, loadMeasure) {
  if (spec.detail === 'provinces') throw new MapError('World Bank and UN measures are for whole countries only.');
  if (spec.compare_with === spec.measure) throw new MapError('compare_with must be a different measure.');
  const first = await loadMeasure(spec.measure), second = spec.compare_with ? await loadMeasure(spec.compare_with) : null;
  const mode = second ? spec.comparison || 'chart' : 'single', op = spec.operation || 'ratio';
  let all = first.years;
  if (second) {
    const info = comparisonInfo({ ...first.source, years: first.years }, { ...second.source, years: second.years }, mode === 'calculate' ? op : 'ratio');
    if (info.error) throw new MapError(info.error);
    all = info.years;
  }
  const last = all.at(-1), name = second ? `${first.label} with ${second.label}` : first.label;
  const check = (year) => {
    if (year != null && !all.includes(String(year))) throw new MapError(`${name} has data for ${all[0]} to ${last}, not ${year}.`);
    return year == null ? null : String(year);
  };
  const from = check(spec.from_year), to = check(spec.to_year), single = check(spec.year) || openingYear({ years: all, values: first.values });
  const years = from || to ? all.filter((year) => year >= (from || all[0]) && year <= (to || last)) : [single];
  if (!years.length) throw new MapError('from_year must not be after to_year.');
  // The app's own rules decide what a comparison is, so a map made here is one it could have made.
  const series = Object.fromEntries([first, second].filter(Boolean).map((one) => [one.source.code, trim(one, years)]));
  let doc;
  try {
    doc = atlasDocument({ indicators: Object.fromEntries(Object.entries(series).map(([code, one]) => [code, one.source])) },
      { a: spec.measure, b: spec.compare_with || '', mode, op }, {}, (indicator) => series[indicator.code]);
  } catch (error) { throw new MapError(error.message); }
  const { label, values, series: sets } = doc.timeline, keys = Object.keys(values);
  return {
    detail: 'countries', regions: await loadRegions('countries'), missed: [], count: keys.length, noun: 'countries', keys,
    series: { label, years, values }, sets, seriesSources: doc.sources.series, derived: doc.derived,
    source: [first, second].filter(Boolean).map((one) => credit(one.source)).join('; '),
    destination: 'explore', atlas: doc.atlas
  };
}

/** A map of colored places or points alone, with no data to color by. */
async function fromPlaces(spec, loadRegions) {
  const { detail, regions } = await chooseDetail(Object.keys(spec.place_colors || {}), spec.detail, loadRegions);
  return { detail, regions, missed: [], count: 0, noun: detail === 'provinces' ? 'subdivisions' : 'countries', data: {} };
}

/** A longitude/latitude rectangle, as if drawn on the map. */
function drawnArea({ west, east, south, north, name }) {
  if (south >= north) throw new MapError('In focus_area, south must be less than north.');
  if (west === east) throw new MapError('In focus_area, west and east must differ. For the whole way round, use -180 and 180.');
  // ±180 are one meridian, so a band around the world has to stop just short of it.
  const whole = east - west >= 360;
  return focusForBox({ west: whole ? -179.999 : west, east: whole ? 179.999 : east, south, north }, name?.trim());
}

function chooseFocus(spec, { detail, regions, keys = [], former }, countries) {
  if (spec.focus && spec.focus_area) throw new MapError('Give either focus or focus_area, and not both.');
  if (spec.focus_area) return drawnArea(spec.focus_area);
  if (spec.focus === 'none') return null;
  if (spec.focus) {
    const key = buildMatcher(regions)(spec.focus);
    if (key) return { kind: 'region', key, detail, name: regions.find((region) => region.key === key).name };
    const gone = former?.find(spec.focus);
    if (gone) return { kind: 'region', key: gone.key, detail, name: gone.names[0] };
    const country = detail === 'provinces' && buildMatcher(countries)(spec.focus);
    const box = country && boxAround(regions.filter((region) => region.country === country), countries.find((region) => region.key === country).name);
    if (box) return box;
    throw new MapError(`"${spec.focus}" is not a place on this map. Check it with find_regions, or use "none".`);
  }
  // A map of one country's states would otherwise open on the whole world.
  if (detail !== 'provinces' || !keys.length) return null;
  const wanted = new Set(keys), shown = regions.filter((region) => wanted.has(region.key));
  return new Set(shown.map((region) => region.country)).size === 1 ? boxAround(shown, shown[0].countryName) : null;
}

/** Every year's values at once, so that a scale suits the whole timeline. */
function everyYear({ data, timeline, derived }) {
  if (!hasTimeline(timeline)) return timelineFrame(data, timeline, 0, derived);
  const all = {};
  timeline.years.forEach((_, i) => {
    for (const [key, entry] of Object.entries(timelineFrame(data, timeline, i, derived))) {
      if (all[key]) all[key].fields.push(...(entry.fields || []));
      else all[key] = { ...entry, fields: [...(entry.fields || [])] };
    }
  });
  return all;
}

function chooseColors(spec, state) {
  const frame = everyYear(state), fields = analyzeFields(frame);
  if (!fields.length) {
    if (Object.values(frame).some((entry) => entry.color) || state.points?.length) return {};
    throw new MapError('No column can be colored. It needs numbers for at least two places, or categories that repeat.');
  }
  const wanted = spec.color_by;
  if (wanted && !fields.some((field) => field.field === wanted)) throw new MapError(`There is no usable column "${wanted}". Columns: ${list(fields.map((field) => field.field))}.`);
  const field = wanted || (hasTimeline(state.timeline) ? state.timeline.label : defaultChoropleth(frame).field);
  const { kind, values } = fields.find((entry) => entry.field === field) || {};
  if (!kind) throw new MapError(`"${field}" cannot be colored. It needs numbers for at least two places, or categories that repeat.`);
  if (spec.scale === 'log' && kind === 'numeric' && values.some((v) => v <= 0)) throw new MapError('A log scale needs every value to be above zero. Use linear or quantile.');
  return defaultChoropleth(frame, {
    field,
    ramp: kind === 'categorical' ? 'categories' : spec.custom_colors ? 'custom' : spec.colors || 'viridis',
    scale: spec.scale || (kind === 'numeric' ? suggestScale(values) : 'linear'),
    reverse: !!spec.reverse_colors,
    min: spec.min ?? null, max: spec.max ?? null, midpoint: spec.midpoint ?? null,
    categoryColors: spec.category_colors || {},
    prefixes: { ...state.choropleth?.prefixes, ...(typeof spec.unit_prefix === 'string' ? { [field]: spec.unit_prefix } : spec.unit_prefix) },
    ...(spec.custom_colors ? { customColors: { mid: '', ...spec.custom_colors } } : {})
  });
}

function calculate(definitions, { data, timeline }) {
  const names = new Set([...Object.keys(timeline.series), ...Object.values(data).flatMap((entry) => (entry.fields || []).map((field) => field.k))]);
  return definitions.map(({ name, a, b = '', operation }) => {
    if (names.has(name)) throw new MapError(`There is already a column "${name}". Give the calculated field another name.`);
    if (operation === 'year_over_year') {
      if (!timeline.series[a]) throw new MapError(`year_over_year needs a yearly measure, and "${a}" is not one.`);
    } else for (const column of [a, b]) {
      if (!names.has(column)) throw new MapError(`Calculated field "${name}" uses "${column}", which is not a column. Columns: ${list([...names])}.`);
    }
    names.add(name);
    return { name, a, b, op: OPERATIONS[operation] };
  });
}

/** Manual colors, which win over the data's. Answers the names that matched nothing. */
function paintPlaces(state, colors, regions, former) {
  const names = Object.keys(colors), match = buildMatcher(regions, names), missed = [];
  state.data = { ...state.data };
  for (const name of names) {
    const key = match(name) || (state.timeline.borders && former.keyOf(name));
    if (key) state.data[key] = { fields: [], ...state.data[key], color: colors[name] };
    else missed.push(name);
  }
  return missed;
}

/** Point the timeline at one of its measures. */
function showMeasure(state, label) {
  const { years, values } = state.timeline.series[label], year = state.timeline.years[state.frameIndex];
  state.timeline = { ...state.timeline, label, years, values };
  state.frameIndex = Math.max(0, years.includes(year) ? years.indexOf(year) : years.length - 1);
}

/** Everything about a map except its data. `state` has its data already. */
function applyLook(state, spec) {
  const { timeline } = state;
  if (spec.hide_timeline && spec.editable) throw new MapError('hide_timeline works on view-only maps. Leave out editable.');
  state.projection = spec.projection || 'naturalEarth';
  state.view = spec.view || 'map';
  state.themePreference = spec.theme || 'system';
  state.theme = ['light', 'dark'].includes(spec.theme) ? spec.theme : undefined;
  state.mapColors = { water: null, land: null, border: null, ...spec.map_colors };
  state.rotationsPerMinute = spec.rotation || 0;
  state.layers = { rivers: !!spec.layers?.rivers, lakes: spec.layers?.lakes !== false, graticule: !!spec.layers?.grid };
  state.timeline = { ...timeline, secondsPerFrame: spec.seconds_per_frame || 1, lockScale: spec.lock_scale !== false, showValues: !!spec.show_numbers, compactValues: spec.short_numbers !== false };
  if (state.atlas?.mode === 'maps' && state.view === 'globe') throw new MapError('Two maps side by side need the flat map. Leave out view, or use another comparison.');
}

async function finish(state, spec, source) {
  const meta = {
    title: spec.title, description: spec.description || '', author: spec.author || 'Made with an AI assistant', ...(spec.date ? { date: spec.date } : {}),
    // Shown beside the map, so a reader can tell sourced numbers from unsourced ones.
    source: source || 'not given'
  };
  return encodeState(state, { viewOnly: !spec.editable, meta, interactiveTimeline: !spec.hide_timeline && state.timeline.years.length !== 1 });
}

const reportOn = (state, more) => ({
  borders: !!state.timeline.borders, choropleth: state.choropleth, legend: legendFor(state), years: state.timeline.years, year: state.timeline.years[state.frameIndex],
  measures: Object.keys(state.timeline.series), focus: state.focus, detail: state.detail, points: state.points?.length || 0, atlas: state.atlas, ...more
});

/** What a request describes, as the same document a share link carries. */
export async function buildMap(spec, { loadRegions, loadMeasure, loadFormer }) {
  const former = formerIndex(await loadFormer());
  const bare = !spec.csv && !spec.measure && (Object.keys(spec.place_colors || {}).length || spec.points_csv);
  if (!spec.csv === !spec.measure && !bare) throw new MapError('Give either csv or measure, and not both.');
  if ([spec.csv, spec.points_csv, ...(spec.more_csv || [])].reduce((sum, csv) => sum + (csv?.length || 0), 0) > MAX_CSV) throw new MapError('All the CSV data together may be at most 1 MB.');
  if (!spec.measure && spec.compare_with) throw new MapError('compare_with works with measure. To compare your own data, put both columns in csv and use calculated_fields.');
  const found = spec.measure ? await fromMeasure(spec, loadRegions, loadMeasure) : bare ? await fromPlaces(spec, loadRegions) : await fromCSV(spec, loadRegions, former);
  if (spec.more_csv?.length && spec.measure) throw new MapError('more_csv works with csv, not with measure.');
  const more = spec.more_csv?.length ? addTimelines(found, spec.more_csv, former) : [];
  const { series } = found, source = found.source || spec.source?.trim() || '';
  const calculated = (spec.calculated_fields || []).map((field) => field.name);
  // A name that is not one of the measures is the name for an unnamed one.
  if (series && spec.csv && spec.color_by && ![series.label, ...more.map((one) => one.label), ...calculated].includes(spec.color_by)) series.label = spec.color_by;
  const origin = { kind: 'mcp', name: source || 'Data from an AI assistant' };
  const from = (matched, missed, years) => ({ ...origin, matching: { matched, missed, ...(years ? { years } : {}) } });
  const extra = spec.points_csv ? readPoints(spec.points_csv, 'points_csv') : null;
  const missed = [...found.missed, ...more.flatMap((one) => one.missed), ...(extra?.missed || [])];
  const state = {
    destination: found.destination || 'create', atlas: found.atlas, detail: found.detail,
    data: found.data || {}, points: [...(found.points || []), ...(extra?.points || [])].map((point, i) => ({ ...point, id: `point-${i}` })), derived: found.derived || [],
    timeline: series ? { ...series, series: found.sets || Object.fromEntries([series, ...more].map(({ label, years, values }) => [label, { years, values }])) }
      : { label: 'Value', years: [], values: {}, series: {} },
    sources: {
      data: found.data && !bare ? from(found.count, found.missed) : null,
      series: found.seriesSources || (series ? Object.fromEntries([{ ...series, matched: found.count, missed: found.missed }, ...more].map((one) => [one.label, from(one.matched, one.missed, one.years.length)])) : {})
    }
  };
  setBorders(state, spec.historical_borders);
  if (spec.calculated_fields?.length) state.derived = [...state.derived, ...calculate(spec.calculated_fields, state)];
  if (series) {
    state.frameIndex = spec.year == null ? series.years.length - 1 : series.years.indexOf(String(spec.year));
    if (state.timeline.series[spec.color_by] && spec.color_by !== series.label) showMeasure(state, spec.color_by);
    const { years } = state.timeline;
    if (spec.year != null) state.frameIndex = years.indexOf(String(spec.year));
    if (state.frameIndex < 0) throw new MapError(`The map covers ${years[0]} to ${years.at(-1)}, not ${spec.year}.`);
  } else state.frameIndex = 0;
  const unpainted = paintPlaces(state, spec.place_colors || {}, found.regions, former);
  if (bare && !state.points.length && unpainted.length === Object.keys(spec.place_colors).length) throw new MapError(`No place name was recognized (${list(unpainted, 10)}). Check them with find_regions.`);
  state.choropleth = found.points || bare ? {} : chooseColors(spec, state);
  state.focus = chooseFocus(spec, { ...found, former: spec.historical_borders && former, keys: found.keys || Object.keys(state.data) }, await loadRegions('countries'));
  applyLook(state, spec);
  return {
    state: await finish(state, spec, source),
    report: reportOn(state, { count: bare ? Object.keys(state.data).length || state.points.length : found.count, noun: bare && !Object.keys(state.data).length ? 'points' : found.noun, missed: [...missed, ...unpainted], source,
      former: [...new Set([found, ...more].flatMap((one) => one.former || []))], lives: former })
  };
}

const present = (entries) => Object.fromEntries(Object.entries(entries).filter(([, value]) => value != null && value !== ''));

/** The settings of a map made in the app, in this server's terms. */
function specOf(map) {
  const { choropleth: c = {}, timeline = {}, mapColors, layers = {}, meta = {} } = map;
  const colors = present(mapColors || {});
  return present({
    title: meta?.title || 'Shared map', description: meta?.description, source: meta?.source, author: meta?.author || 'Shared from Terra Cognita', date: meta?.date,
    color_by: c.field, colors: RAMPS[c.ramp] && !['categories', 'custom'].includes(c.ramp) ? c.ramp : null,
    custom_colors: c.ramp === 'custom' ? present(c.customColors || {}) : null, category_colors: c.categoryColors,
    reverse_colors: c.reverse || null, scale: c.scale, min: c.min, max: c.max, midpoint: c.midpoint, unit_prefix: c.prefixes?.[c.field],
    // Terra Historica has projections this app lacks.
    projection: PROJECTIONS[map.projection] ? map.projection : 'naturalEarth', view: map.view || 'globe', theme: map.themePreference || map.theme, map_colors: Object.keys(colors).length ? colors : null,
    rotation: map.rotationsPerMinute, layers: { rivers: layers.rivers !== false, lakes: layers.lakes !== false, grid: !!layers.graticule },
    seconds_per_frame: timeline.secondsPerFrame, lock_scale: timeline.lockScale === false ? false : null, historical_borders: timeline.borders || null, show_numbers: timeline.showValues || null, short_numbers: timeline.compactValues === false ? false : null,
    hide_timeline: map.staticTimeline || null, editable: !map.viewOnly || null
  });
}

/** The settings tied to a map's data, which mean nothing for other data. */
const COLOR_KEYS = ['color_by', 'colors', 'custom_colors', 'category_colors', 'reverse_colors', 'scale', 'min', 'max', 'midpoint', 'unit_prefix'];
const COLUMN_KEYS = ['color_by', 'scale', 'min', 'max', 'midpoint', 'category_colors', 'unit_prefix'];
const DATA_KEYS = ['csv', 'measure', 'more_csv', 'calculated_fields', 'compare_with', 'comparison', 'operation', 'source', 'year', 'from_year', 'to_year', 'detail', ...COLUMN_KEYS];
const MEASURE_KEYS = ['compare_with', 'comparison', 'operation', 'from_year', 'to_year'];

/** One request with the changes of another: what the changes make meaningless goes. */
export function mergeSpec(old, changes, remove) {
  const spec = { ...old };
  if (changes.csv || changes.measure) {
    // Corrected rows of the same dataset keep its source.
    for (const key of DATA_KEYS) if (key !== 'source' || changes.measure || old.measure) delete spec[key];
  }
  // Another comparison is another column, which the old one's name and limits do not fit.
  if (['compare_with', 'comparison', 'operation'].some((key) => changes[key] !== undefined || remove.includes(key))) for (const key of COLUMN_KEYS) delete spec[key];
  // The borders carry over to newer numbers, when those have years to draw them for.
  if ((changes.csv && !isTimelineCSV(changes.csv)) || (changes.compare_with && changes.comparison !== 'calculate')) delete spec.historical_borders;
  for (const key of remove) delete spec[key];
  if (changes.colors) delete spec.custom_colors;
  if (changes.editable) delete spec.hide_timeline;
  if (changes.hide_timeline) delete spec.editable;
  if (changes.focus) delete spec.focus_area;
  if (changes.focus_area) delete spec.focus;
  return { ...spec, ...changes };
}

/** The area of focus in this server's terms. */
const focusOf = (focus) => !focus ? {} : focus.kind === 'box'
  ? { focus_area: { west: focus.west, south: focus.south, east: focus.east, north: focus.north, ...(focus.name ? { name: focus.name } : {}) } }
  : { focus: focus.name || focus.key };

/** The measures behind a World Bank or UN map, as the request that would make it, or null for any other map. */
function measureSpec({ atlas, timeline, sources, data, points, derived, frameIndex }) {
  const years = timeline?.years || [], source = sources?.series?.[timeline?.label];
  const code = atlas?.a || (!derived?.length && isMeasure(source) ? source.code : null);
  if (!code || Object.keys(data || {}).length || points?.length) return null;
  const compared = atlas?.b && atlas.mode !== 'single';
  return { measure: code, ...(compared ? { compare_with: atlas.b, comparison: atlas.mode, operation: atlas.op } : {}),
    ...(years.length > 1 ? { from_year: Number(years[0]), to_year: Number(years.at(-1)) } : {}), ...(years.length ? { year: Number(years[frameIndex || 0]) } : {}) };
}

/** What the app's Data panel does to a map: new values for places, and columns or measures taken out. */
function editData(state, { set_values: values = {}, drop_columns: drop = [] }, regions, former) {
  const { timeline } = state, data = structuredClone(state.data), missed = [], columns = Object.values(values).flatMap(Object.keys);
  const yearly = columns.find((column) => timeline.series[column]);
  if (yearly) throw new MapError(`"${yearly}" is a yearly measure. To change it, send all its years in more_csv under the same name.`);
  const names = Object.keys(values), match = buildMatcher(regions, names);
  for (const name of names) {
    const key = match(name) || (timeline.borders && former.keyOf(name));
    if (!key) { missed.push(name); continue; }
    const entry = data[key] || { fields: [] }, fields = (entry.fields || []).map((field) => ({ ...field }));
    for (const [column, value] of Object.entries(values[name])) {
      const at = fields.findIndex((field) => field.k === column), field = { k: column, v: String(value) };
      if (value === null) { if (at >= 0) fields.splice(at, 1); } else if (at >= 0) fields[at] = field; else fields.push(field);
    }
    data[key] = { ...entry, fields };
  }
  if (names.length && missed.length === names.length) throw new MapError(`No place name was recognized in set_values (${list(missed, 10)}). Check them with find_regions.`);
  const has = new Set([...Object.keys(timeline.series), ...state.derived.map((one) => one.name), ...Object.values(data).flatMap((entry) => (entry.fields || []).map((field) => field.k))]);
  const unknown = drop.filter((name) => !has.has(name));
  if (unknown.length) throw new MapError(`There is no column "${unknown[0]}" to drop. Columns: ${list([...has])}.`);
  const gone = new Set(drop);
  for (const [key, entry] of Object.entries(data)) {
    entry.fields = (entry.fields || []).filter((field) => !gone.has(field.k));
    if (!entry.fields.length && !entry.color) delete data[key];
  }
  state.data = data;
  state.derived = state.derived.filter((one) => ![one.name, one.a, one.b].some((name) => gone.has(name)));
  if (drop.some((name) => timeline.series[name])) {
    const series = Object.fromEntries(Object.entries(timeline.series).filter(([name]) => !gone.has(name)));
    state.timeline = { ...timeline, series };
    state.sources = { ...state.sources, series: Object.fromEntries(Object.entries(state.sources?.series || {}).filter(([name]) => !gone.has(name))) };
    if (!series[timeline.label]) {
      const [next] = Object.keys(series);
      if (next) showMeasure(state, next); else { state.timeline = { ...state.timeline, label: 'Value', years: [], values: {}, borders: false }; state.frameIndex = 0; }
    }
  }
  return missed;
}

/** A project file the app wrote, or the bare region values its Data panel takes, as an encoded map. */
export async function readProject(text) {
  let json;
  try { json = JSON.parse(text); } catch { throw new MapError('project is not valid JSON. Send the whole project file.'); }
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new MapError('project is not a Terra Cognita project file.');
  if (json.destination === 'history') throw new MapError('That project shows the historical atlas. Open it with create_history_map.');
  if (json.v > 1) throw new MapError('That project was made by a newer version of Terra Cognita.');
  const whole = json.v || json.data || json.timeline || json.choropleth;
  let map;
  try { map = sanitizePayload(whole ? json : { data: json }); } catch (error) { throw new MapError(`The project could not be read: ${error.message}`); }
  if (!hasUserContent(map)) throw new MapError('There is no data in that project.');
  // Bare values have no look of their own. A project that shows none was saved that way.
  if (!whole) { map.timeline = { series: {}, years: [], values: {}, ...map.timeline }; if (analyzeFields(map.data).length) map.choropleth = chooseColors({}, { ...map, derived: [] }); }
  const { title, ...credits } = map.meta || map.shareMeta || {};
  // Opens as a view-only map, like any other made here, unless editable is asked for.
  return encodeState({ ...map, view: map.view || 'map', layers: map.layers || { rivers: false, lakes: true }, destination: destinationFor(map) }, { viewOnly: true, meta: { author: 'Made with an AI assistant', title: title || map.name || '', ...credits } });
}

/** A changed copy of a map that has no request beside it, such as one shared from the app. Its data can be edited or replaced. */
export async function restyleMap(encoded, { set_values, drop_columns, ...changes }, remove, { loadRegions, loadFormer, loadMeasure }) {
  const map = await decodeState(encoded), edits = Object.keys(set_values || {}).length || drop_columns?.length;
  const gone = ['more_csv'].filter((key) => remove.includes(key));
  if (gone.length) throw new MapError('To take a yearly measure out of this map, name it in drop_columns.');
  if (edits && (changes.csv || changes.measure)) throw new MapError('Give either new data (csv or measure), or set_values and drop_columns.');
  const spec = specOf(map), measured = measureSpec(map);
  const rebuild = changes.csv || changes.measure || (measured && MEASURE_KEYS.some((key) => changes[key] !== undefined || remove.includes(key)));
  if (rebuild) {
    if (edits) throw new MapError('Change the measures first, then edit the map that makes with set_values or drop_columns.');
    // The player was only hidden because there was nothing to play.
    if (map.timeline?.years?.length === 1) delete spec.hide_timeline;
    const old = { ...spec, ...focusOf(map.focus), ...measured };
    // Its own source describes the old numbers, and a measure brings its own.
    delete old.source;
    const next = mergeSpec(old, changes, remove);
    if (!changes.measure && !changes.csv && changes.year === undefined && (next.year < next.from_year || next.year > next.to_year)) delete next.year;
    return buildMap(next, { loadRegions, loadFormer, loadMeasure });
  }
  const given = [...MEASURE_KEYS, 'detail'].filter((key) => changes[key] !== undefined || remove.includes(key));
  if (given.length) throw new MapError(`That cannot be changed on this map without new data (${given.join(', ')}). Send csv or measure too.`);
  const touched = (keys) => keys.some((key) => changes[key] !== undefined || remove.includes(key));
  // Another column's limits and unit mean nothing for this one.
  if (changes.color_by && changes.color_by !== spec.color_by) for (const key of COLUMN_KEYS) delete spec[key];
  for (const key of remove) delete spec[key];
  if (changes.colors) delete spec.custom_colors;
  if (changes.editable) delete spec.hide_timeline;
  if (changes.hide_timeline) delete spec.editable;
  Object.assign(spec, changes);

  const detail = map.detail === 'provinces' ? 'provinces' : 'countries', regions = await loadRegions(detail);
  const empty = { label: 'Value', years: [], values: {}, series: {} }, timeline = { ...empty, ...map.timeline };
  // Maps saved before there could be several measures hold only the one on screen.
  if (timeline.years.length && !timeline.series[timeline.label]) timeline.series = { ...timeline.series, [timeline.label]: { years: timeline.years, values: timeline.values } };
  const state = {
    destination: map.destination, atlas: map.atlas, detail, data: map.data || {}, points: map.points || [], derived: map.derived || [], timeline,
    sources: map.sources, choropleth: map.choropleth || {}, frameIndex: map.frameIndex || 0, focus: map.focus || null
  };
  const former = formerIndex(await loadFormer()), missed = [];
  setBorders(state, spec.historical_borders);
  if (remove.includes('unit_prefix')) state.choropleth = { ...state.choropleth, prefixes: {} };
  if (changes.more_csv?.length) {
    const more = addTimelines({ series: hasTimeline(state.timeline) && {}, regions, detail }, changes.more_csv, former);
    state.timeline = { ...state.timeline, series: { ...state.timeline.series, ...Object.fromEntries(more.map(({ label, years, values }) => [label, { years, values }])) } };
    state.sources = { ...state.sources, series: { ...state.sources?.series, ...Object.fromEntries(more.map(({ label, matched, missed: lost, years }) =>
      [label, { kind: 'mcp', name: changes.source || 'Data from an AI assistant', matching: { matched, missed: lost, years: years.length } }])) } };
    missed.push(...more.flatMap((one) => one.missed));
    // A measure sent again under its own name replaces the one on screen.
    if (more.some(({ label }) => label === state.timeline.label)) showMeasure(state, state.timeline.label);
  }
  if (edits) {
    missed.push(...editData(state, { set_values, drop_columns }, regions, former));
    if (!state.timeline.borders) delete spec.historical_borders;
  }
  // Explore shows one measure as its source gave it, so a map with other data leaves it, as "Save as a map" does.
  if ((edits || changes.more_csv?.length) && state.destination === 'explore') { state.destination = 'create'; state.atlas = null; }
  if (touched(['points_csv'])) {
    const extra = changes.points_csv ? readPoints(changes.points_csv, 'points_csv') : { points: [], missed: [] };
    state.points = extra.points; missed.push(...extra.missed);
  }
  if (touched(['calculated_fields'])) state.derived = calculate(changes.calculated_fields || [], state);
  if (remove.includes('place_colors')) state.data = Object.fromEntries(Object.entries(state.data).map(([key, { color, ...entry }]) => [key, entry]).filter(([, entry]) => entry.fields?.length));
  if (touched(['place_colors'])) missed.push(...paintPlaces(state, changes.place_colors || {}, regions, former));
  if (changes.color_by && state.timeline.series[changes.color_by]) showMeasure(state, changes.color_by);
  if (changes.year != null) {
    state.frameIndex = state.timeline.years.indexOf(String(changes.year));
    if (state.frameIndex < 0) throw new MapError(state.timeline.years.length ? `The map covers ${state.timeline.years[0]} to ${state.timeline.years.at(-1)}, not ${changes.year}.` : 'The map has no years.');
  }
  // A map that colors nothing by its data keeps it so, until asked.
  if ((edits && state.choropleth?.field) || touched([...COLOR_KEYS, 'calculated_fields', 'historical_borders', 'more_csv'])) {
    // The column on screen may be gone, or have never been chosen.
    if (!changes.color_by && spec.color_by && !analyzeFields(everyYear(state)).some(({ field }) => field === spec.color_by)) for (const key of COLOR_KEYS) if (changes[key] === undefined) delete spec[key];
    state.choropleth = chooseColors(spec, state);
  }
  if (touched(['focus', 'focus_area'])) state.focus = changes.focus || changes.focus_area ? chooseFocus(changes, { detail, regions, former: spec.historical_borders && former }, await loadRegions('countries')) : null;
  applyLook(state, spec);
  const keys = [...new Set([...Object.keys(state.data), ...Object.keys(state.timeline.values)])], places = keys.filter((key) => !isPast(key)).length;
  return {
    state: await finish(state, spec, spec.source),
    report: reportOn(state, { count: places || state.points.length, noun: places ? detail === 'provinces' ? 'subdivisions' : 'countries' : 'points', missed, source: spec.source,
      former: keys.filter(isPast).map((key) => former.byKey.get(key)?.names[0]).filter(Boolean), lives: former })
  };
}

function legendFor({ data, choropleth }) {
  if (choropleth.kind !== 'categorical') return null;
  return buildColorModel(data, choropleth, { noData: '#ccc', land: '#ccc' }).legend.items.map((item) => `${item.label} ${item.color}`);
}

export function describe({ count, noun, missed, choropleth, legend, years, year, measures = [], focus, source, points, atlas, borders, former = [], lives }) {
  const one = { points: 'point', countries: 'country', subdivisions: 'subdivision' };
  const lines = [`${count} ${count === 1 ? one[noun] : noun} on the map.`];
  if (missed.length) lines.push(`Not recognized, so missing from the map: ${list(missed)}. Fix these names (find_regions suggests matches) and call update_map, or tell the user they are missing.`);
  if (borders) {
    lines.push(`The borders of each year are drawn (${BORDERS_FROM} to ${BORDERS_TO}; other years use today's). They are from Cliopatria, CC BY 4.0, which the map credits.`);
    const states = [...new Map(former.map((name) => [lives.find(name)?.key, lives.find(name)])).values()].filter(Boolean);
    if (states.length) lines.push(`${states.length} former ${states.length === 1 ? 'state' : 'states'} with data: ${list(states.map(lifetime))}. Values for other years are not shown, because the source draws no such state then.`);
  } else if (former.length) lines.push(`Former states, hidden because the map has today's borders: ${list(former)}. To show them, and the borders of each year, call update_map with historical_borders: true. If a country of today was meant, use its present name.`);
  if (points && noun !== 'points') lines.push(`${points} ${points === 1 ? 'point' : 'points'} on top.`);
  if (legend) lines.push(`Colored by "${choropleth.field}": ${list(legend, 20)}.`);
  else if (choropleth.field) lines.push(`Colored by "${choropleth.field}" on a ${choropleth.scale} scale, ${choropleth.ramp} colors.`);
  if (atlas && atlas.mode !== 'single') lines.push({ chart: 'The two measures are compared in a chart, under Explore.', maps: 'The two measures are shown on maps side by side.', calculate: 'The map shows the two measures combined into one.' }[atlas.mode]);
  else if (measures.length > 1) lines.push(`Measures to switch between: ${list(measures)}.`);
  if (years?.length > 1) lines.push(`Timeline ${years[0]} to ${years.at(-1)}, opening on ${year}.`);
  else if (year) lines.push(`Shows ${year} only, with nothing to play. For an animated timeline of a World Bank or UN measure, call update_map with from_year and to_year.`);
  if (focus) lines.push(`Framed on ${focus.name}.`);
  lines.push(source ? `Source shown: ${source}` : 'No source was given, so the map says "Source: not given". Tell the user, and add one with update_map if you have it.');
  return lines.join('\n');
}

/** The text of a saved map's data, in the form create_map takes: one CSV for its columns, one for each yearly measure and one for its points. */
function dataOf(map, regions, former) {
  const match = buildMatcher(regions), byKey = new Map(regions.map((region) => [region.key, region]));
  const cell = (value) => (/[",\n\r]/.test(value) ? `"${String(value).replace(/"/g, '""')}"` : String(value ?? ''));
  const table = (rows) => rows.map((row) => row.map(cell).join(',')).join('\n');
  // A name two places share is no use to send back.
  const nameOf = (key) => { const region = byKey.get(key); return region ? (match(region.name) === key ? region.name : region.uniqueCode) : former.byKey.get(key)?.names[0] || key; };
  const { data = {}, timeline = {}, points = [] } = map, parts = [], entries = Object.entries(data).filter(([, entry]) => entry.fields?.length);
  if (entries.length) {
    const columns = [...new Set(entries.flatMap(([, entry]) => entry.fields.map((field) => field.k)))];
    parts.push(['Columns', table([['place', ...columns], ...entries.map(([key, { fields }]) => { const of = new Map(fields.map((field) => [field.k, field.v])); return [nameOf(key), ...columns.map((column) => of.get(column) ?? '')]; })])]);
  }
  const series = { ...timeline.series, ...(timeline.years?.length && !timeline.series?.[timeline.label] ? { [timeline.label]: timeline } : {}) };
  for (const [label, { years, values }] of Object.entries(series)) parts.push([label, table([[label, ...years], ...Object.entries(values).map(([key, byYear]) => [nameOf(key), ...years.map((y) => byYear[y] ?? '')])])]);
  if (points.length) parts.push(['Points', table([['name', 'latitude', 'longitude', 'size', 'color'], ...points.map(({ name, lat, lng, size, color }) => [name, lat, lng, size, color])])]);
  return parts;
}

const MAX_TEXT = 60_000;

/** A saved map in words: its settings under the names the tools take, and what it holds. `data` adds the numbers. */
export async function readMap(encoded, { data = false } = {}, { loadRegions, loadFormer }) {
  const map = await decodeState(encoded), detail = map.detail === 'provinces' ? 'provinces' : 'countries';
  const regions = await loadRegions(detail), former = formerIndex(await loadFormer()), { title, ...settings } = specOf(map);
  const names = new Map(regions.map((region) => [region.key, region.name])), { derived = [], points = [], timeline = {} } = map, entries = Object.entries(map.data || {});
  const painted = entries.filter(([, entry]) => entry.color).map(([key, entry]) => [names.get(key) || former.byKey.get(key)?.names[0] || key, entry.color]);
  const back = Object.fromEntries(Object.entries(OPERATIONS).map(([name, id]) => [id, name]));
  Object.assign(settings, { detail }, measureSpec(map), focusOf(map.focus), painted.length ? { place_colors: Object.fromEntries(painted) } : {},
    derived.length && !map.atlas ? { calculated_fields: derived.map(({ name, a, b, op }) => ({ name, a, ...(b ? { b } : {}), operation: back[op] || op })) } : {});
  const columns = [...new Set(entries.flatMap(([, entry]) => (entry.fields || []).map((field) => field.k)))], years = timeline.years || [];
  const places = new Set([...entries.map(([key]) => key), ...Object.keys(timeline.values || {})]).size;
  const lines = [title, '', `Settings: ${JSON.stringify(settings)}`, '', `${places} ${detail === 'provinces' ? 'subdivisions' : 'countries'} with data or a color${points.length ? `, and ${points.length} points` : ''}.`];
  if (columns.length) lines.push(`Columns: ${list(columns)}.`);
  for (const [label, one] of Object.entries(timeline.series || {})) lines.push(`Yearly measure: ${label}, ${one.years[0]} to ${one.years.at(-1)}${label === timeline.label ? `, on screen at ${years[map.frameIndex || 0]}` : ''}.`);
  if (data) {
    let room = MAX_TEXT;
    for (const [label, csv] of dataOf(map, regions, former)) {
      const whole = csv.length <= room, shown = whole ? csv : csv.slice(0, Math.max(0, csv.lastIndexOf('\n', room)));
      lines.push('', `${label}:`, shown, ...(whole ? [] : ['(Cut off here. export_map with format csv has all of it.)']));
      room = Math.max(0, room - shown.length);
    }
  }
  return lines.join('\n');
}

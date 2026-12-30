import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geoArea } from 'd3-geo';
import { createBorders, hasData } from '../src/borders/frames.js';
import { BORDERS_CREDIT, BORDERS_FROM, BORDERS_TO, bordersAvailable } from '../src/borders/model.js';
import { formerStates, isPast } from '../src/borders/former.js';
import { decodeDataset, toRegions } from '../src/geo.js';
import { exportAssets } from '../src/htmlExport.js';
import { buildMatcher, csvToTimeline } from '../src/parsers.js';
import { decodeState, encodeState } from '../src/share.js';
import { coverageAt, timelineExtent, timelineFrame } from '../src/timeline.js';
import { showsBorders } from '../src/workspace.js';

const json = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const countries = toRegions(decodeDataset(json('public/data/ne_10m_admin_0_countries_dissolved.topo.json')), 'countries');
const today = new Map(countries.map((r) => [r.key, r]));
const names = json('src/borders/former-states.json');
const former = formerStates(names);
const borders = createBorders(json('public/data/borders/since-1900.json'));
const keysIn = (year, has) => new Map(borders.frame(year, countries, has).regions.map((r) => [r.key, r]));

// --- every year is complete and each key means one thing --------------------
for (let year = BORDERS_FROM; year <= BORDERS_TO; year++) {
  const { regions } = borders.frame(year, countries);
  assert.ok(regions.length > 55, `${year} has a full map`);
  assert.equal(new Set(regions.map((r) => r.key)).size, regions.length, `${year} repeats no key`);
  for (const r of regions) {
    assert.ok(isPast(r.key) ? names.some(([key]) => key === r.key) : today.has(r.key), `${r.key} in ${year} is known`);
    assert.ok(r.name && r.point.every(Number.isFinite) && r.feature.geometry.coordinates.length && r.border, `${r.key} in ${year} can be drawn`);
  }
}
for (const year of [1900, 1950, 2000]) for (const r of borders.frame(year, countries).regions) {
  assert.ok(geoArea(r.feature) < Math.PI, `${r.name} in ${year} is not inside out`);
}

// --- borders really move, and rows find the right state ----------------------
const y1910 = keysIn(1910), y1930 = keysIn('1930'), y1960 = keysIn(1960), y2020 = keysIn(2020);
assert.ok(y1910.has('past:austria-hungary') && !y1930.has('past:austria-hungary'));
assert.ok(y1930.has('past:soviet-union') && !y1930.has('RUS') && y2020.has('RUS'));
assert.ok(geoArea(y1910.get('DEU').feature) > 1.3 * geoArea(y2020.get('DEU').feature), 'Germany was larger in 1910');
assert.equal(y1910.get('DEU').name, 'Germany');
assert.ok(y1960.has('past:east-germany') && y1960.has('past:west-germany') && !y1960.has('DEU'));
assert.strictEqual(borders.frame(1930, countries).regions[0].feature, y1930.values().next().value.feature, 'outlines are reused between frames');

// A country with data but no state that year keeps its figure, on its own land.
const data = { NGA: { fields: [{ k: 'x', v: '5' }] }, UKR: { fields: [{ k: 'x', v: '' }] }, FRA: { fields: [{ k: 'x', v: '1' }] } };
const held = keysIn(1930, hasData(data));
assert.strictEqual(held.get('NGA').feature, today.get('NGA').feature);
assert.deepEqual(held.get('NGA').border.coordinates, [], 'no border is drawn that did not exist');
assert.ok(!held.has('UKR'), 'a blank is not data');
assert.equal([...held.keys()].at(-1), 'NGA', 'drawn over the state that held it');

// Outside the covered years, today's borders.
for (const year of [1899, 2027]) {
  const { regions } = borders.frame(year, countries);
  assert.deepEqual(regions.map((r) => r.key), countries.map((r) => r.key));
  assert.ok(regions.every((r) => r.border.coordinates.length));
}

// --- importing ---------------------------------------------------------------
assert.equal(former('USSR'), 'past:soviet-union');
assert.equal(former('the soviet union'), 'past:soviet-union');
assert.equal(former('Atlantis'), null);
const match = buildMatcher(countries);
for (const [key, ...list] of names) if (json('data/borders/identities.json').past[key.slice(5)]) {
  for (const name of list) assert.ok(!match(name), `${name} is not also a present-day country`);
}
const csv = 'GDP,1950,2000\nUSSR,500,\nFrance,100,200\nAtlantis,1,1';
const plain = csvToTimeline(csv, countries);
assert.deepEqual([plain.matched, plain.missed, plain.former], [1, ['USSR', 'Atlantis'], []]);
const parsed = csvToTimeline(csv, countries, former);
assert.deepEqual([parsed.matched, parsed.missed, parsed.former], [1, ['Atlantis'], ['USSR']]);

// A former state affects nothing until the borders that show it are on.
const off = { label: 'GDP', years: parsed.years, values: parsed.values, series: {} }, on = { ...off, borders: true };
assert.deepEqual(Object.keys(timelineFrame({}, off, 0)), ['FRA']);
assert.deepEqual(Object.keys(timelineFrame({}, on, 0)).sort(), ['FRA', 'past:soviet-union']);
assert.deepEqual([timelineExtent(off).max, timelineExtent(on).max], [200, 500]);
assert.deepEqual([coverageAt(off, 0), coverageAt(on, 0)], [1, 2]);

// --- an option, off until chosen, for country timelines --------
const state = { destination: 'create', detail: 'countries', timeline: on, data: {} };
assert.ok(showsBorders(state));
for (const patch of [{ timeline: off }, { detail: 'provinces' }, { timeline: { ...on, years: ['1850', '1899'] } }]) {
  assert.ok(!showsBorders({ ...state, ...patch }), JSON.stringify(patch).slice(0, 60));
}
assert.ok(showsBorders({ ...state, destination: 'explore' }), 'presets have the option too');
assert.ok(!bordersAvailable({ years: [] }, 'countries'));
assert.ok(exportAssets(state).includes('borders'));
assert.ok(!exportAssets({ ...state, timeline: off }).includes('borders'));
const { normalizeTimeline } = await import('../src/store.js');
assert.ok(!('borders' in normalizeTimeline(off)));
assert.equal(normalizeTimeline((await decodeState(await encodeState(state))).timeline).borders, true, 'the choice travels in a link');

// --- the license's terms -----------------------------------------------------
const licenses = readFileSync(new URL('../DATA-LICENSES.md', import.meta.url), 'utf8');
for (const part of [BORDERS_CREDIT.license_url, BORDERS_CREDIT.source_url, 'modified']) assert.ok(licenses.includes(part) || BORDERS_CREDIT.attribution.includes(part));
console.log(`PASS historical borders, ${BORDERS_FROM} to ${BORDERS_TO}: ${names.length} former states, import, option, export and credit`);

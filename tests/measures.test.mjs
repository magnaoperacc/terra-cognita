import assert from 'node:assert/strict';
import { openingYear } from '../src/timeline.js';
import { comparisonInfo, atlasDocument, sourceCredits } from '../src/worldBank.js';
import { expandCatalog, filtersOf, searchMeasures } from '../src/measures/catalog.js';
import { splitUnit, measureParts } from '../src/measures/names.js';
import { unSeries } from '../src/measures/un.js';
import { fetchWorldBankMeasure, worldBankSeries } from '../src/measures/worldBank.js';
import { destinationFor, showsBorders } from '../src/workspace.js';
import { normalizeTimeline } from '../src/store.js';

// --- names --------------------------------------------------------------------
assert.deepEqual(splitUnit('Under-five mortality rate, by sex (deaths per 1,000 live births)'), { title: 'Under-five mortality rate, by sex', unit: 'deaths per 1,000 live births' });
assert.deepEqual(splitUnit('GDP (constant 2015 (US$))'), { title: 'GDP', unit: 'constant 2015 (US$)' });
assert.deepEqual(splitUnit('Population, total'), { title: 'Population, total', unit: '' });
assert.deepEqual(splitUnit('(a) only'), { title: '(a) only', unit: '' });
assert.deepEqual(measureParts('sdg:SH_DYN_MORT~2'), { provider: 'un', base: 'sdg:SH_DYN_MORT', file: 'sdg-SH_DYN_MORT', split: 2 });
assert.deepEqual(measureParts('SP.POP.TOTL'), { provider: 'wb', base: 'SP.POP.TOTL', split: 0 });
assert.equal(measureParts('sdg:../../x').file, undefined, 'an id cannot leave its folder');

// --- the World Bank's answers ---------------------------------------------------
const countries = [['FRA', 'FR', 'France'], ['CIV', 'CI', "Cote d'Ivoire"], ['AIA', 'AI', 'Anguilla']];
const entry = { id: 'X.Y', name: 'Thing (%)', sourceId: '3', source: 'Governance', license: 'CC BY 4.0' };
const row = (iso3, id, value, date, v, more = {}) => ({ indicator: { id: 'X.Y' }, country: { id, value }, countryiso3code: iso3, date, value: v, obs_status: '', ...more });
const answer = [{ page: 1, pages: 1, total: 8, lastupdated: '2026-09-25' }, [
  row('FRA', 'FR', 'France', '2001', 5), row('FRA', 'FR', 'France', '2000', null), row('', 'CIV', "Cote d'Ivoire", '2000', 2),
  row('', '', 'Anguilla', '2001', 3, { obs_status: 'E', footnote: 'Estimate' }), row('WLD', '1W', 'World', '2001', 99), row('', '', 'Sub-Saharan Africa', '2001', 9),
  row('FRA', 'FR', 'France', '2099', 7), row('FRA', 'FR', 'France', '2001Q1', 7)]];
const info = { sourceNote: 'What it is.', sourceOrganization: 'Someone' };
const wb = worldBankSeries(entry, answer, info, countries, '2026-12-30T00:00:00Z');
assert.deepEqual(wb.values, { FRA: { 2001: 5 }, CIV: { 2000: 2 }, AIA: { 2001: 3 } }, 'matched by either code or by name; groups, blanks, projections and quarters are left out');
assert.deepEqual(wb.years, ['2000', '2001']);
assert.equal(wb.label, 'Thing (%)');
assert.deepEqual(wb.source.notes, { AIA: { 2001: { status: 'E', footnote: 'Estimate' } } });
assert.equal(wb.source.kind, 'world-bank'); assert.equal(wb.source.code, 'X.Y'); assert.equal(wb.source.latestYear, '2001');
assert.throws(() => worldBankSeries(entry, [{ page: 1, pages: 1, total: 0 }, null], info, countries), /no yearly figures/);

const asked = [];
const got = await fetchWorldBankMeasure(entry, countries, { fetcher: async (url) => { asked.push(url); return { ok: true, json: async () => /\/country\//.test(url) ? answer : [{ total: 1 }, [info]] }; } });
assert.deepEqual(got.values, wb.values);
assert.ok(asked.every((url) => url.startsWith('https://api.worldbank.org/v2/') && url.includes('source=3')));
await assert.rejects(fetchWorldBankMeasure(entry, countries, { fetcher: async () => { throw new TypeError('failed'); }, tries: 1 }), /World Bank did not answer/);

// --- UN files ---------------------------------------------------------------------
const file = { id: 'sdg:A', name: 'Hunger (%)', title: 'Hunger', unit: '%', retrievedAt: '2026-12-30T00:00:00Z', providers: 'FAO', license: 'UNdata terms', termsUrl: 'https://t', url: 'https://u', publisher: 'United Nations: SDG',
  splits: [{ name: 'Both sexes', years: ['2000', '2001'], values: { FRA: [2.5, null], CIV: [20, 21] }, bounds: { FRA: { 2000: '<2.5' } } }, { name: 'Female', years: ['2001'], values: { CIV: [22] } }] };
const un = unSeries(file, 0);
assert.deepEqual(un.values, { FRA: { 2000: 2.5 }, CIV: { 2000: 20, 2001: 21 } });
assert.match(un.source.notes.FRA[2000].footnote, /<2\.5/);
assert.equal(un.label, 'Hunger (%)');
const female = unSeries(file, 1);
assert.equal(female.label, 'Hunger: Female (%)'); assert.equal(female.source.code, 'sdg:A~1');
assert.throws(() => unSeries(file, 5), /no such/i);
assert.match(sourceCredits({ series: { a: un.source } }, '2000')[0].attribution, /^United Nations: SDG: Hunger \(sdg:A\); %; observation year 2000; retrieved 2026-12-30\. Providers: FAO$/);

// --- the two compare, and same-named measures stay apart ------------------------------
const compare = (a, b, options = {}) => atlasDocument({ indicators: { [a.source.code]: a.source, [b.source.code]: b.source } },
  { a: a.source.code, b: b.source.code, mode: 'calculate', op: 'ratio', ...options }, {}, (source) => (source.code === a.source.code ? a : b));
assert.equal(compare(wb, un).timeline.values.CIV['2000'], 0.1);
const twin = { ...un, label: wb.label };
assert.equal(Object.keys(compare(wb, twin, { mode: 'chart' }).timeline.series).length, 2);
assert.equal(comparisonInfo({ ...wb.source, unit: '', dimension: 'x' }, un.source).unit, '(unit not stated) / (%)');

// --- catalog ---------------------------------------------------------------------------
const catalog = expandCatalog({
  wb: { sources: [{ id: '2', name: 'World Development Indicators' }, { id: '12', name: 'Education Statistics' }], topics: ['Education', 'Health'], licenses: ['CC BY 4.0'],
    measures: [['E.1', 'School enrolment, primary (%)', 1, [0], 90, 2020, 0], ['E.2', 'School enrolment, primary (% gross)', 0, [0], 200, 2025, 0], ['H.1', 'Hospital beds', 0, [1], 180, 2021, 0]] },
  un: { sources: [{ id: 'wpp', name: 'World Population Prospects' }], topics: ['Population'], measures: [['wpp:TFR', 'Fertility rate', 'births per woman', 0, 0, 1, 237, 1950, 2023]] }
});
assert.equal(catalog.length, 4);
assert.deepEqual(searchMeasures(catalog, 'enrolment school').map((m) => m.id), ['E.2', 'E.1'], 'the main database first');
assert.deepEqual(searchMeasures(catalog, 'tfr').map((m) => m.id), ['wpp:TFR'], 'codes are searched');
assert.deepEqual(searchMeasures(catalog, '', { provider: 'un' }).map((m) => m.id), ['wpp:TFR']);
assert.deepEqual(searchMeasures(catalog, '', { source: 'wb:12' }).map((m) => m.id), ['E.1']);
assert.deepEqual(searchMeasures(catalog, '', { topic: 'Health' }).map((m) => m.id), ['H.1']);
assert.ok(filtersOf(catalog).sources.some((s) => s.value === 'un:wpp' && /World Population/.test(s.label)));

// --- presets can use historical borders ----------------------------------------------------
const preset = { destination: 'explore', detail: 'countries', timeline: { ...normalizeTimeline(un), borders: true } };
assert.ok(showsBorders(preset)); assert.ok(!showsBorders({ ...preset, timeline: normalizeTimeline(un) }));
assert.equal(atlasDocument({ indicators: { a: un.source } }, { a: 'a', b: '', mode: 'single' }, preset.timeline, () => un).timeline.borders, true, 'the choice survives picking another measure');
assert.equal(destinationFor({ sources: { series: { a: un.source } } }), 'explore');
// --- databases that refuse footnotes ---------------------------------------------------------
const requests = [], plain = await fetchWorldBankMeasure({ id: 'A9ii', name: 'Exports', sourceId: '30', source: 'Exporters', license: 'CC BY 4.0' }, [['FRA', 'FR', 'France']], { fetcher: async (url) => {
  requests.push(url);
  return url.includes('footnote=y') ? new Response('', { status: 400 }) : Response.json([{ pages: 1 }, [{ countryiso3code: 'FRA', country: { id: 'FR', value: 'France' }, date: '2010', value: 3 }]]);
} });
assert.equal(plain.values.FRA['2010'], 3); assert.equal(requests.filter((url) => url.includes('footnote=y')).length, 1, 'a refusal is not repeated');

// --- a measure opens where most countries report --------------------------------------------
assert.equal(openingYear({ years: ['2000', '2010', '2020'], values: { A: { 2000: 1, 2010: 1 }, B: { 2000: 1, 2010: 1 }, C: { 2000: 1, 2010: 1, 2020: 1 } } }), '2010');
assert.equal(openingYear({ years: ['2000', '2020'], values: { A: { 2000: 1 }, B: { 2020: 1 } } }), '2020');
console.log('PASS measures: World Bank and UN figures, splits, bounds, search, comparison, credits and borders on presets');

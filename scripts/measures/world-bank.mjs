// Writes public/data/measures/world-bank.json, the list of World Bank measures
// that can be mapped, and left-out.json, the ones that cannot and why.
//
//   node scripts/measures/world-bank.mjs <folder for downloads>
//
// Asks for the latest figures of every measure, a few at a time, which takes
// up to an hour. Run it again with the same folder to pick up where it stopped. Run
// united-nations.mjs with that folder first: its left-out list is merged in.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countryFinder } from '../../src/measures/worldBank.js';
import { downloader, pool } from './fetch.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url))), folder = resolve(process.argv[2] || 'measure-downloads');
const API = 'https://api.worldbank.org/v2/', retrievedAt = new Date().toISOString(), thisYear = Number(retrievedAt.slice(0, 4));

const QUARTERLY = 'Published by quarter or month, not by year', REGIONS = 'Figures are for regions inside countries, not for countries', CLASSED = 'Needs a further choice, such as a product or a creditor, that a map by year does not have';
// By database id. Read from each database's own list of dimensions and periods.
const SKIP = { 20: QUARTERLY, 22: QUARTERLY, 23: QUARTERLY, 54: QUARTERLY, 5: REGIONS, 38: REGIONS, 41: REGIONS, 45: REGIONS, 50: REGIONS, 57: 'Old versions of World Development Indicators',
  67: CLASSED, 68: CLASSED, 71: CLASSED, 78: CLASSED, 79: CLASSED, 80: CLASSED, 81: CLASSED, 88: CLASSED, 91: CLASSED, 93: CLASSED };
// These refuse the query for latest figures, so their whole series are read. Any other that does is read whole after it refuses.
const WHOLE = new Set(['82', '83', '86', '87', '92']);
const REUSABLE = /^(Open|CC[ -]BY[ -]?4\.0|CC[ -]BY[ -]3\.0( IGO)?|CC0.*|Creative Commons Attribution 4\.0.*|Attribution 4\.0 International.*)$/i;
const DEFAULT = 'CC BY 4.0 (World Bank default)';

const list = downloader(join(folder, 'wb-list'), { timeout: 60000, tries: 2 });
const rowsOf = (answer) => ({ rows: (answer[1] || []).map((row) => [row.countryiso3code || '', row.country.id, row.country.value, row.date, row.value]) });
const latestOf = (answer) => {
  const latest = new Map();
  for (const row of answer[1] || []) if (row.value != null && !(latest.get(row.country.value)?.date > row.date)) latest.set(row.country.value, row);
  return rowsOf([null, [...latest.values()]]);
};
const latest = downloader(join(folder, 'wb'), { timeout: 45000, slim: (answer) => (!Array.isArray(answer) || answer[0].total == null ? { bad: true } : answer[1]?.length > 400 ? latestOf(answer) : rowsOf(answer)) });

const pages = await Promise.all([1, 2].map((page) => list(`${API}indicator?format=json&per_page=15000&page=${page}`)));
if (pages[0][0].pages > 2) throw new Error('The indicator list has grown past two pages.');
const all = new Map();
// The same code can be in several databases. The main one wins, then the first.
for (const one of pages.flatMap((page) => page[1])) if (!all.has(one.id) || one.source.id === '2') all.set(one.id, one);
const databases = new Map([...all.values()].map((one) => [one.source.id, one.source.value.trim()]));

// Some databases cannot give all their details at once, so those are asked for in parts.
const licenses = new Map(), series = (id, which, page) => list(`${API}sources/${id}/series/${which}/metadata?format=json&per_page=5000&page=${page}`);
const keep = (id, answer) => {
  for (const variable of answer.source[0].concept[0].variable) {
    const license = variable.metatype.find((one) => /^license_type$/i.test(one.id))?.value?.trim();
    if (license) licenses.set(`${id}|${variable.id}`, license);
  }
};
await pool([...databases.keys()].filter((id) => !SKIP[id]), 6, async (id) => {
  const name = databases.get(id), first = await series(id, 'all', 1).catch(() => null);
  if (first?.source) {
    keep(id, first);
    for (let page = 2; page <= first.pages; page++) keep(id, await series(id, 'all', page));
    return;
  }
  const codes = [...all.values()].filter((one) => one.source.id === id).map((one) => one.id), parts = [];
  for (let i = 0; i < codes.length; i += 40) parts.push(codes.slice(i, i + 40));
  const answers = await pool(parts, 3, (part) => series(id, part.map(encodeURIComponent).join(';'), 1));
  const missing = answers.filter((answer) => !answer?.source).length;
  answers.filter((answer) => answer?.source).forEach((answer) => keep(id, answer));
  if (missing) console.log(`No license details for ${missing} of ${parts.length} parts of ${name}; its default terms are used there.`);
}).then((done) => { const bad = done.find((one) => one?.error); if (bad) throw new Error(`Licenses could not be read: ${bad.error.message || bad.error}`); });

const wb = JSON.parse(await readFile(join(root, 'public/data/world-bank/wdi-snapshot.json'), 'utf8'));
const mapped = new Set(wb.crosswalk.entries.map((entry) => entry.worldBankId));
const countries = wb.countries.filter((country) => mapped.has(country.id)).map((country) => [country.id, country.iso2Code, country.name]);
const find = countryFinder(countries), sources = [], topics = [], licenseNames = [], measures = [], leftOut = {}, singly = [];
const index = (array, value, same = (x) => x === value) => { const at = array.findIndex(same); return at >= 0 ? at : array.push(value) - 1; };

const wanted = [...all.values()].filter((one) => !SKIP[one.source.id]);
for (const one of all.values()) if (SKIP[one.source.id]) {
  const entry = leftOut[one.source.id] ||= { source: `World Bank: ${databases.get(one.source.id)}`, measures: 0, reason: SKIP[one.source.id] };
  entry.measures++;
}
let failed = 0;
const read = (one, whole) => latest(`${API}country/all/indicator/${encodeURIComponent(one.id)}?source=${one.source.id}&format=json&${whole ? 'per_page=20000' : 'mrnev=1&per_page=400'}`);
const results = await pool(wanted, 8, async (one) => (WHOLE.has(one.source.id) ? read(one, true) : read(one, false).catch(() => read(one, true))),
  (done, total) => { if (done % 1000 === 0) console.log(`${done} of ${total}`); });
wanted.forEach((one, i) => {
  const answer = results[i], name = one.name.replace(/\s+/g, ' ').trim(), out = (reason) => singly.push({ id: one.id, name, source: `World Bank: ${databases.get(one.source.id)}`, reason });
  if (!answer || answer.error) { failed++; out('The World Bank did not answer when the list was made'); return; }
  const license = licenses.get(`${one.source.id}|${one.id}`);
  if (license && !REUSABLE.test(license)) { out(`Its terms do not allow free reuse: ${license}`); return; }
  const found = new Map();
  for (const [iso3, id, country, date, value] of answer.rows || []) {
    const key = value != null && /^\d{4}$/.test(date) && find({ countryiso3code: iso3, country: { id, value: country } });
    if (key) found.set(key, Math.min(Number(date), thisYear));
  }
  if (found.size < 2) { out('Fewer than two countries on the map have yearly figures'); return; }
  measures.push([one.id, name, index(sources, { id: one.source.id, name: databases.get(one.source.id) }, (source) => source.id === one.source.id),
    one.topics.map((topic) => topic.value?.trim()).filter(Boolean).map((topic) => index(topics, topic)), found.size, Math.max(...found.values()), index(licenseNames, license && license !== 'Open' ? license.replace('CC BY-', 'CC BY ') : DEFAULT)]);
});
await writeFile(join(root, 'public/data/measures/world-bank.json'), JSON.stringify({ retrievedAt, sources, topics, licenses: licenseNames, countries, measures }));

const un = JSON.parse(await readFile(join(folder, 'un-left-out.json'), 'utf8').catch(() => '[]')).map((one) => ({ ...one, source: 'United Nations' }));
const BROKEN = 'The UN service answers with an error';
await writeFile(join(root, 'public/data/measures/left-out.json'), JSON.stringify({
  retrievedAt,
  databases: [...Object.values(leftOut),
    { source: 'UNdata: National accounts, five collections', reason: 'Given in each country’s own currency, so one color scale would compare unlike amounts. The World Bank has national accounts in US dollars.' },
    { source: 'UNdata: Energy balances', reason: 'The Energy Statistics Database, which is included, in other units' },
    { source: 'UNdata: SDMX country data', reason: 'National submissions from about two dozen countries, covered for all countries by the development goals database' },
    { source: 'UNdata: World Development Indicators', reason: 'A copy of the World Bank’s, which are included' },
    { source: 'UNdata: Millennium Development Goals', reason: `${BROKEN}. Replaced by the development goals database, which is included.` },
    { source: 'UNdata: UNESCO education statistics', reason: `${BROKEN}. The World Bank’s education database has them.` },
    { source: 'UNdata: Greenhouse gas inventories', reason: `${BROKEN}. The development goals and World Bank databases have emissions.` },
    { source: 'UNdata: Environmental-economic accounts, two collections', reason: 'Few countries report, with several further choices per figure' }],
  measures: [...singly, ...un]
}, null, 1));
console.log(`${measures.length} World Bank measures listed; ${singly.length} left out singly, ${failed} of them unanswered`);
if (failed > wanted.length / 100) process.exitCode = 1;

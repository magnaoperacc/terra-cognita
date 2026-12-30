// Writes the UN measures the app stores: public/data/measures/un.json and one
// file per series in public/data/measures/un/.
//
//   node scripts/measures/united-nations.mjs <folder for downloads>
//
// Downloads about 1 GB and takes an hour, most of it the development goals
// service. Run it again with the same folder to pick up where it stopped.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV } from '../../src/parsers.js';
import { labelOf, splitUnit } from '../../src/measures/names.js';
import { downloader, pool } from './fetch.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url))), out = join(root, 'public/data/measures');
const folder = resolve(process.argv[2] || 'measure-downloads');
const retrievedAt = new Date().toISOString(), thisYear = Number(retrievedAt.slice(0, 4));
const BY_IGO = { license: 'CC BY 3.0 IGO', termsUrl: 'https://creativecommons.org/licenses/by/3.0/igo/' };
const UNDATA = { license: 'UNdata terms: free to copy and share with citation', termsUrl: 'https://data.un.org/Host.aspx?Content=UNdataUse' };

export const SOURCES = [
  { id: 'wpp', name: 'World Population Prospects 2024', publisher: 'United Nations: World Population Prospects 2024', ...BY_IGO },
  { id: 'hdr', name: 'Human Development Report 2026', publisher: 'United Nations Development Programme: Human Development Report 2026', ...BY_IGO },
  { id: 'sdg', name: 'Sustainable Development Goals database', publisher: 'United Nations: Global SDG Indicators Database', ...UNDATA },
  { id: 'una', name: 'Energy Statistics Database', publisher: 'United Nations: Energy Statistics Database, UNdata', ...UNDATA }
];

const geography = JSON.parse(await readFile(join(root, 'public/data/ne_10m_admin_0_countries_dissolved.topo.json'), 'utf8')).objects.geography.geometries;
const known = new Set(geography.map((one) => one.properties.ISO_A3));
const text = async (name, url, unpack = (bytes) => bytes.toString('utf8')) => {
  const file = join(folder, name);
  if (!existsSync(file)) {
    const response = await fetch(url, { signal: AbortSignal.timeout(170000), headers: /data\.un\.org/.test(url) ? { Accept: 'application/vnd.sdmx.data+csv;version=1.0.0' } : {} });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    await mkdir(folder, { recursive: true });
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  return unpack(readFileSync(file));
};
const round = (n) => Number(n.toPrecision(10));

/** Collects { country, year, value } and hands back a compact split, or null when there is too little for a map. */
function splitOf(name, rows) {
  const years = [...new Set(rows.map((row) => row.year))].sort(), values = {}, bounds = {};
  for (const { key, year, value, bound } of rows) {
    (values[key] ||= new Array(years.length).fill(null))[years.indexOf(year)] = round(value);
    if (bound) (bounds[key] ||= {})[year] = bound;
  }
  return Object.keys(values).length < 2 ? null : { name, years, values, ...(Object.keys(bounds).length ? { bounds } : {}) };
}

const leftOut = [];
const measures = [];
const topics = [];
const topicIndex = (name) => { if (!topics.includes(name)) topics.push(name); return topics.indexOf(name); };
await rm(join(out, 'un'), { recursive: true, force: true });
await mkdir(join(out, 'un'), { recursive: true });

async function save({ id, title, unit, topic, splits, definition = '', providers, url, showFirst = false }) {
  const kept = splits.filter(Boolean), source = SOURCES.findIndex((one) => id.startsWith(`${one.id}:`));
  if (!kept.length) { leftOut.push({ id, name: labelOf(title, unit), reason: 'Fewer than two countries on the map have figures' }); return; }
  const { publisher, license, termsUrl } = SOURCES[source];
  await writeFile(join(out, 'un', `${id.replace(':', '-')}.json`), JSON.stringify({ id, title, unit, definition, providers, publisher, license, termsUrl, url, retrievedAt, ...(showFirst ? { showFirst } : {}), splits: kept }));
  const first = kept[0];
  measures.push([id, title, unit, source, topicIndex(topic), kept.length, Object.keys(first.values).length, Number(first.years[0]), Number(first.years.at(-1))]);
}

// --- World Population Prospects: estimates only, so nothing after 2023 -----------
const WPP_BASE = 'https://population.un.org/wpp/';
const T = 1000;
// column: [title, unit, topic, multiplier]
const WPP = {
  TPopulation1July: ['Population', 'people, 1 July', 'Population', T], TPopulation1Jan: ['Population on 1 January', 'people', 'Population', T],
  TPopulationMale1July: ['Male population', 'people, 1 July', 'Population', T], TPopulationFemale1July: ['Female population', 'people, 1 July', 'Population', T],
  PopDensity: ['Population density', 'people per square km', 'Population'], PopSexRatio: ['Sex ratio of the population', 'males per 100 females', 'Population'], MedianAgePop: ['Median age', 'years', 'Population'],
  NatChange: ['Natural change of population, births minus deaths', 'people', 'Population', T], NatChangeRT: ['Rate of natural change', 'per 1,000 people', 'Population'],
  PopChange: ['Population change', 'people', 'Population', T], PopGrowthRate: ['Population growth rate', '%', 'Population'], DoublingTime: ['Population doubling time', 'years', 'Population'],
  Births: ['Births', 'births', 'Fertility', T], Births1519: ['Births to women aged 15 to 19', 'births', 'Fertility', T], CBR: ['Crude birth rate', 'births per 1,000 people', 'Fertility'],
  TFR: ['Fertility rate', 'births per woman', 'Fertility'], NRR: ['Net reproduction rate', 'surviving daughters per woman', 'Fertility'], MAC: ['Mean age at childbearing', 'years', 'Fertility'], SRB: ['Sex ratio at birth', 'males per 100 female births', 'Fertility'],
  Deaths: ['Deaths', 'deaths', 'Mortality', T], DeathsMale: ['Male deaths', 'deaths', 'Mortality', T], DeathsFemale: ['Female deaths', 'deaths', 'Mortality', T], CDR: ['Crude death rate', 'deaths per 1,000 people', 'Mortality'],
  ...Object.fromEntries([['LEx', 'at birth'], ['LE15', 'at age 15'], ['LE65', 'at age 65'], ['LE80', 'at age 80']].flatMap(([code, at]) =>
    [['', ''], ['Male', ', male'], ['Female', ', female']].map(([suffix, sex]) => [code + suffix, [`Life expectancy ${at}${sex}`, 'years', 'Mortality']]))),
  InfantDeaths: ['Infant deaths, under age 1', 'deaths', 'Mortality', T], IMR: ['Infant mortality rate', 'deaths per 1,000 live births', 'Mortality'], LBsurvivingAge1: ['Live births surviving to age 1', 'births', 'Mortality', T],
  Under5Deaths: ['Deaths under age 5', 'deaths', 'Mortality', T], Q5: ['Under-five mortality rate', 'deaths per 1,000 live births', 'Mortality'],
  ...Object.fromEntries([['Q0040', 'before age 40', '1,000 live births'], ['Q0060', 'before age 60', '1,000 live births'], ['Q1550', 'between ages 15 and 50', '1,000 alive at 15'], ['Q1560', 'between ages 15 and 60', '1,000 alive at 15']].flatMap(([code, when, per]) =>
    [['', ''], ['Male', ', male'], ['Female', ', female']].map(([suffix, sex]) => [code + suffix, [`Risk of dying ${when}${sex}`, `deaths per ${per}`, 'Mortality']]))),
  NetMigrations: ['Net migration', 'people', 'Migration', T], CNMR: ['Net migration rate', 'per 1,000 people', 'Migration']
};
const isoOf = new Map();
{
  const csv = await text('wpp.csv.gz', `${WPP_BASE}assets/Excel%20Files/1_Indicator%20(Standard)/CSV_FILES/WPP2024_Demographic_Indicators_Medium.csv.gz`, (bytes) => gunzipSync(bytes).toString('utf8').replace(/^\uFEFF/, ''));
  const [header, ...lines] = parseCSV(csv), at = Object.fromEntries(header.map((name, i) => [name, i]));
  const rows = lines.filter((line) => line[at.ISO3_code]);
  for (const line of rows) isoOf.set(String(Number(line[at.LocID])), line[at.ISO3_code]);
  const used = rows.filter((line) => known.has(line[at.ISO3_code]) && Number(line[at.Time]) <= 2023);
  for (const [column, [title, unit, topic, times = 1]] of Object.entries(WPP)) {
    if (!(column in at)) throw new Error(`World Population Prospects has no column ${column}`);
    const found = used.filter((line) => line[at[column]] !== '').map((line) => ({ key: line[at.ISO3_code], year: line[at.Time], value: Number(line[at[column]]) * times }));
    await save({ id: `wpp:${column}`, title, unit, topic: `Population: ${topic}`, splits: [splitOf('Total', found)], providers: 'UN DESA, Population Division', url: WPP_BASE,
      definition: 'Estimates for 1950 to 2023. The UN’s projections for later years are left out.' });
  }
}

// --- Human Development Report -------------------------------------------------------
{
  const HDR = {
    hdi: ['Human Development Index', '0 to 1'], le: ['Life expectancy at birth', 'years'], eys: ['Expected years of schooling', 'years'], mys: ['Mean years of schooling', 'years'], gnipc: ['Gross national income per person', '2021 PPP $'],
    gdi: ['Gender Development Index', 'female to male HDI'], hdi_f: ['Human Development Index, female', '0 to 1'], hdi_m: ['Human Development Index, male', '0 to 1'],
    le_f: ['Life expectancy at birth, female', 'years'], le_m: ['Life expectancy at birth, male', 'years'], eys_f: ['Expected years of schooling, female', 'years'], eys_m: ['Expected years of schooling, male', 'years'],
    mys_f: ['Mean years of schooling, female', 'years'], mys_m: ['Mean years of schooling, male', 'years'], gni_pc_f: ['Gross national income per person, female', '2021 PPP $'], gni_pc_m: ['Gross national income per person, male', '2021 PPP $'],
    ihdi: ['Inequality-adjusted Human Development Index', '0 to 1'], coef_ineq: ['Coefficient of human inequality', ''], loss: ['Human development lost to inequality', '%'],
    ineq_le: ['Inequality in life expectancy', '%'], ineq_edu: ['Inequality in education', '%'], ineq_inc: ['Inequality in income', '%'],
    gii: ['Gender Inequality Index', '0 to 1'], mmr: ['Maternal mortality ratio', 'deaths per 100,000 live births', 2023], abr: ['Adolescent birth rate', 'births per 1,000 women aged 15 to 19'],
    se_f: ['At least some secondary education, female', '% of ages 25 and older'], se_m: ['At least some secondary education, male', '% of ages 25 and older'], pr_f: ['Seats in parliament held by women', '%'], pr_m: ['Seats in parliament held by men', '%'],
    lfpr_f: ['Labour force participation, female', '% of ages 15 and older'], lfpr_m: ['Labour force participation, male', '% of ages 15 and older'],
    phdi: ['Planetary pressures-adjusted Human Development Index', '0 to 1'], diff_hdi_phdi: ['Difference between HDI and its planetary pressures-adjusted value', '%'],
    co2_prod: ['Carbon dioxide emissions per person, production', 'tonnes', 2024], mf: ['Material footprint per person', 'tonnes', 2024], pop_total: ['Population, HDR', 'people', null, 1e6]
  };
  // The publisher's code book says the last years of three columns repeat an earlier one. Repeats are not figures, so they stop there.
  const csv = await text('hdr.csv', 'https://hdr.undp.org/sites/default/files/2026_HDR/HDR26_Composite_indices_complete_time_series.csv', (bytes) => new TextDecoder('windows-1252').decode(bytes));
  const [header, ...lines] = parseCSV(csv.replace(/^(\uFEFF|ï»¿)/, '')), iso = header.findIndex((name) => name.toLowerCase() === 'iso3');
  for (const [column, [title, unit, last = null, times = 1]] of Object.entries(HDR)) {
    const cells = header.map((name, i) => [name.toLowerCase().match(new RegExp(`^${column}_(\\d{4})$`))?.[1], i]).filter(([year]) => year && (!last || Number(year) <= last));
    if (!cells.length) throw new Error(`The Human Development Report has no column ${column}`);
    const found = lines.filter((line) => known.has(line[iso])).flatMap((line) => cells.filter(([, i]) => line[i] !== '' && Number.isFinite(Number(line[i]))).map(([year, i]) => ({ key: line[iso], year, value: Number(line[i]) * times })));
    await save({ id: `hdr:${column}`, title, unit, topic: 'Human development', splits: [splitOf('Total', found)], providers: 'UNDP Human Development Report Office and the agencies it cites', url: 'https://hdr.undp.org/data-center/documentation-and-downloads' });
  }
}

// --- Development goals ----------------------------------------------------------------
const GOALS = ['No poverty', 'Zero hunger', 'Good health and well-being', 'Quality education', 'Gender equality', 'Clean water and sanitation', 'Affordable and clean energy', 'Decent work and economic growth', 'Industry, innovation and infrastructure',
  'Reduced inequalities', 'Sustainable cities and communities', 'Responsible consumption and production', 'Climate action', 'Life below water', 'Life on land', 'Peace, justice and strong institutions', 'Partnerships for the goals'];
const TOTALS = new Set(['BOTHSEX', 'ALLAGE', 'ALLAREA', 'TOTAL', '_T', 'ALL', 'T', 'NA']);
{
  const api = 'https://unstats.un.org/sdgapi/v1/sdg/Series/';
  const get = downloader(join(folder, 'sdg'), { timeout: 150000, slim: (page) => (Array.isArray(page) ? page : {
    totalPages: page.totalPages, totalElements: page.totalElements, dimensions: page.dimensions, attributes: page.attributes,
    rows: page.data.map((row) => [row.geoAreaCode, row.geoAreaName, row.timePeriodStart, row.value, row.dimensions, row.attributes, row.source, (row.footnotes || []).filter(Boolean)])
  }) });
  const url = (code, page) => `${api}Data?seriesCode=${code}&pageSize=2000&page=${page}`;
  const list = await get(`${api}List?allreleases=false`);
  const notCountries = {};
  await pool(list, 4, async (series) => {
    const first = await get(url(series.code, 1)), pages = [first];
    for (let page = 2; page <= (first?.totalPages || 0); page++) pages.push(await get(url(series.code, page)));
    const names = Object.fromEntries((first?.dimensions || []).map((dimension) => [dimension.id, Object.fromEntries(dimension.codes.map((code) => [code.code, code.description]))]));
    const units = Object.fromEntries(((first?.attributes || []).find((one) => one.id === 'Units')?.codes || []).map((code) => [code.code, code.description]));
    const groups = new Map(), agencies = new Map(), cells = new Set(), unitsSeen = new Map();
    for (const page of pages) for (const [area, , start, raw, dimensions, attributes, provider] of page?.rows || []) {
      const key = isoOf.get(String(Number(area))), year = Math.floor(Number(start));
      if (!key || !known.has(key)) { if (key) notCountries[key] = true; continue; }
      if (dimensions['Reporting Type'] && dimensions['Reporting Type'] !== 'G') continue; // Global figures only; the others are each country's own version.
      const shown = String(raw ?? '').trim().replace(/,/g, ''), match = /^([<>]=?)?\s*(-?\d*\.?\d+(?:e[+-]?\d+)?)$/i.exec(shown);
      if (!match || year > thisYear) continue;
      const parts = Object.entries(dimensions).filter(([name]) => name !== 'Reporting Type').sort(([a], [b]) => a.localeCompare(b));
      const unit = attributes?.Units || '', id = JSON.stringify([parts, unit]);
      if (!groups.has(id)) groups.set(id, { parts, unit, rows: [] });
      if (cells.has(`${id}${key}${year}`)) continue;
      cells.add(`${id}${key}${year}`);
      groups.get(id).rows.push({ key, year: String(year), value: Number(match[2]), bound: match[1] ? shown : '' });
      unitsSeen.set(unit, (unitsSeen.get(unit) || 0) + 1);
      if (provider) { const short = provider.replace(/\s+/g, ' ').slice(0, 160); agencies.set(short, (agencies.get(short) || 0) + 1); }
    }
    const described = series.description.replace(/\s+/g, ' ').trim(), split = splitUnit(described), all = [...groups.values()];
    // A dimension that never changes says nothing about one split over another.
    const varies = new Set([...new Set(all.flatMap((group) => group.parts.map(([name]) => name)))].filter((name) => new Set(all.map((group) => group.parts.find(([n]) => n === name)?.[1])).size > 1));
    const total = (group) => group.parts.filter(([name, code]) => varies.has(name) && !TOTALS.has(code)).length;
    all.sort((a, b) => total(a) - total(b) || new Set(b.rows.map((row) => row.key)).size - new Set(a.rows.map((row) => row.key)).size);
    const unitName = (code) => (units[code] || '').replace(/\s*\(.*$/, '').toLowerCase();
    const splits = all.map((group) => splitOf([...group.parts.filter(([name, code]) => varies.has(name) && !TOTALS.has(code)).map(([name, code]) => names[name]?.[code] || code), ...(unitsSeen.size > 1 ? [unitName(group.unit)] : [])].filter(Boolean).join(', ') || 'Total', group.rows)).filter(Boolean);
    const goal = Number(series.goal[0]);
    await save({ id: `sdg:${series.code}`, title: split.title, unit: split.unit || (unitsSeen.size === 1 ? unitName([...unitsSeen.keys()][0]) : ''), topic: `Goal ${goal}: ${GOALS[goal - 1]}`, splits,
      showFirst: splits.length > 1 && splits[0].name !== 'Total', definition: `Development goal indicator ${series.indicator.join(', ')}.`,
      providers: [...agencies].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name).join('; ') || 'UN Statistics Division', url: 'https://unstats.un.org/sdgs/dataportal' });
  }).then((results) => { for (const [i, one] of results.entries()) if (one?.error) { console.log('FAILED', list[i].code, one.error); process.exitCode = 1; } });
}

// --- Energy --------------------------------------------------------------------------------
{
  const structure = await text('energy-structure.xml', 'https://data.un.org/ws/rest/dataflow/UNSD/DF_UNDATA_ENERGY/1.2?references=all');
  const codes = (id) => Object.fromEntries([...(structure.match(new RegExp(`<structure:Codelist id="${id}"[\\s\\S]*?</structure:Codelist>`))?.[0] || '').matchAll(/<structure:Code id="([^"]+)"[\s\S]*?<common:Name xml:lang="en">([^<]*)/g)].map(([, code, name]) => [code, name.replaceAll('&amp;', '&').trim()]));
  const products = codes('CL_COMMODITY_NRG'), flows = codes('CL_TRANSACTION_NRG'), UNITS = { M3: 'cubic metres', MW: 'megawatts', TJ: 'terajoules', GWHR: 'gigawatt-hours', TN: 'metric tons' };
  const groups = new Map();
  for (let year = 1990; year < thisYear; year++) {
    const [header, ...lines] = parseCSV(await text(`energy_${year}.csv`, `https://data.un.org/ws/rest/data/UNSD,DF_UNDATA_ENERGY,1.2/all?startPeriod=${year}&endPeriod=${year}`)), at = Object.fromEntries(header.map((name, i) => [name, i]));
    for (const line of lines) {
      const key = isoOf.get(String(Number(line[at.REF_AREA]))), value = Number(line[at.OBS_VALUE]);
      if (!key || !known.has(key) || line[at.FREQ] !== 'A' || line[at.OBS_VALUE] === '' || !Number.isFinite(value)) continue;
      const product = line[at.COMMODITY], id = `${line[at.TRANSACTION]}|${line[at.UNIT_MEASURE]}`;
      if (!groups.has(product)) groups.set(product, new Map());
      if (!groups.get(product).has(id)) groups.get(product).set(id, []);
      groups.get(product).get(id).push({ key, year: String(year), value: value * 10 ** Number(line[at.UNIT_MULT] || 0) });
    }
  }
  for (const [product, found] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const main = [...found.keys()].map((id) => id.split('|')[1]).sort((a, b) => [...found.keys()].filter((id) => id.endsWith(b)).length - [...found.keys()].filter((id) => id.endsWith(a)).length)[0];
    const reach = (rows) => new Set(rows.map((row) => row.key)).size;
    const order = [...found].sort(([a, x], [b, y]) => (b.endsWith(main) - a.endsWith(main)) || (/^(01|018)\|/.test(b) - /^(01|018)\|/.test(a)) || reach(y) - reach(x));
    await save({ id: `una:${product}`, title: (products[product] || product).replace(/^Of which: (.)/, (_, letter) => `Part reported separately: ${letter}`), unit: UNITS[main] || main, topic: 'Energy', showFirst: true, providers: 'UN Statistics Division', url: 'https://data.un.org/',
      definition: 'Yearly figures from the UN energy statistics questionnaire and national sources.',
      splits: order.map(([id, rows]) => { const [flow, unit] = id.split('|'); return splitOf(`${flows[flow] || flow}${unit === main ? '' : `, in ${UNITS[unit] || unit}`}`, rows); }) });
  }
}

measures.sort((a, b) => a[0].localeCompare(b[0]));
await writeFile(join(out, 'un.json'), JSON.stringify({ retrievedAt, sources: SOURCES.map(({ id, name }) => ({ id, name })), topics, measures }));
await writeFile(join(folder, 'un-left-out.json'), JSON.stringify(leftOut, null, 1));
console.log(`${measures.length} UN measures, ${measures.reduce((sum, one) => sum + one[5], 0)} with their splits; ${leftOut.length} left out; ${(await readdir(join(out, 'un'))).length} files`);

import { searchMeasures, expandCatalog } from '../src/measures/catalog.js';
import { FEATURED, PROVIDERS, isBundled } from '../src/measures/featured.js';
import { measureParts } from '../src/measures/names.js';
import { unSeries } from '../src/measures/un.js';
import { fetchWorldBankMeasure } from '../src/measures/worldBank.js';
import { formatNumber } from '../src/choropleth.js';
import { buildMatcher } from '../src/parsers.js';
import { foldName } from '../src/regionNames.js';
import { openingYear } from '../src/timeline.js';
import { MapError } from './buildMap.js';

/**
 * Every measure the app has, for the tools. `readData` reads a file of the
 * build's data/measures, and `readBundled` one of the four kept in mcp-data.
 */
export function measureLibrary({ readData, readBundled, fetcher }) {
  let catalog;
  const loadCatalog = () => (catalog ||= Promise.all([readData('world-bank.json'), readData('un.json')])
    .then(([wb, un]) => ({ measures: expandCatalog({ wb, un }), countries: wb.countries }))
    .catch((error) => { catalog = null; throw error; }));
  const unknown = (id) => new MapError(`There is no measure "${id}". Search for one with list_indicators.`);
  return {
    loadCatalog,
    async loadMeasure(id) {
      if (isBundled(id)) return readBundled(id);
      const { measures, countries } = await loadCatalog(), { provider, base, file, split } = measureParts(id);
      const entry = measures.find((one) => one.id === base);
      if (!entry) throw unknown(id);
      try {
        return provider === 'un' ? unSeries(await readData(`un/${file}.json`), split) : await fetchWorldBankMeasure(entry, countries, { fetcher, timeout: 25000 });
      } catch (error) {
        if (provider === 'un' && split) throw unknown(id);
        throw new MapError(error.message);
      }
    }
  };
}

const LIMIT = 30;
const line = (one) => `${one.id}: ${one.name}${one.unit ? ` (${one.unit})` : ''}. ${PROVIDERS[one.provider]}, ${one.source.trim()}. ${one.count} countries, ${one.first ? `${one.first} to ${one.latest}` : `latest ${one.latest}`}.`
  + (one.splits > 1 ? ` ${one.splits} splits: list them with splits_of.` : '');

/** The text of list_indicators. */
export async function listMeasures({ search, provider, splits_of: id }, { loadCatalog, loadMeasures, readData }) {
  if (id) {
    const { provider: from, base, file } = measureParts(id);
    if (from !== 'un' || !(await loadCatalog()).measures.some((one) => one.id === base)) throw new MapError(`"${id}" has no splits.`);
    const { splits } = await readData(`un/${file}.json`);
    return splits.slice(0, 300).map((split, i) => `${i ? `${base}~${i}` : base}: ${split.name}, ${Object.keys(split.values).length} countries, ${split.years[0]} to ${split.years.at(-1)}`).join('\n')
      + (splits.length > 300 ? `\nand ${splits.length - 300} more, numbered up to ${base}~${splits.length - 1}` : '');
  }
  const from = { world_bank: 'wb', united_nations: 'un' }[provider] || '';
  if (search?.trim() || from) {
    const found = searchMeasures((await loadCatalog()).measures, search || '', { provider: from });
    if (!found.length) return 'No measure matches. Try fewer or other words.';
    return `${found.length} ${found.length === 1 ? 'measure' : 'measures'}${found.length > LIMIT ? `, the first ${LIMIT} shown. Add words to narrow it` : ''}.\n\n${found.slice(0, LIMIT).map(line).join('\n')}`;
  }
  const { measures } = await loadCatalog(), byId = new Map(measures.map((one) => [one.id, one]));
  return [
    ...(await loadMeasures()).map((m) => `${m.code}: ${m.title}, ${m.unit}, ${m.firstYear} to ${m.latestYear}. ${m.definition} (${m.source}, retrieved ${m.retrievedAt.slice(0, 10)})`),
    ...FEATURED.filter((one) => one.provider === 'un' && byId.has(one.id)).map((one) => line(byId.get(one.id))),
    `These are the most used of ${measures.length.toLocaleString('en-US')} World Bank and UN measures. Give search to find others.`
  ].join('\n\n');
}

/** The text of read_measure: what the app shows about a measure, its table and its trends. */
export async function readMeasure({ measure, places, year, from_year: from, to_year: to }, { loadMeasure, loadRegions, loadGuides }) {
  const { label, years, values, source } = await loadMeasure(measure), countries = await loadRegions('countries');
  if (places && year != null) throw new MapError('year lists every country for one year. With places, use from_year and to_year.');
  if (!places && (from != null || to != null)) throw new MapError('from_year and to_year need places. Without places, give one year.');
  if (!years.length) throw new MapError(`${label} has no figures.`);
  const check = (wanted) => { if (wanted != null && !years.includes(String(wanted))) throw new MapError(`${label} has data for ${years[0]} to ${years.at(-1)}, not ${wanted}.`); return wanted == null ? null : String(wanted); };
  const lines = [`${label} (${source.code})`, ...(source.definition ? [source.definition] : []), ''];
  if (places) {
    if (from != null && to != null && from > to) throw new MapError('from_year must not be after to_year.');
    const shown = years.filter((one) => (from == null || Number(one) >= from) && (to == null || Number(one) <= to)), match = buildMatcher(countries, places), missed = [];
    if (!shown.length) throw new MapError(`${label} has data for ${years[0]} to ${years.at(-1)}.`);
    // Only the bundled World Bank measures come with its groups, such as World.
    const groups = isBundled(measure) ? Object.values((await loadGuides()).groups) : [];
    for (const place of places) {
      const key = match(place), group = !key && groups.find(({ name }) => foldName(name) === foldName(place));
      if (!key && !group) { missed.push(place); continue; }
      const figures = key ? values[key] : group.values[measure], notes = (key && source.notes?.[key]) || {};
      const row = shown.filter((one) => figures?.[one] != null).map((one) => `${one}: ${figures[one]}${notes[one]?.status ? ` [${notes[one].status}]` : ''}`);
      lines.push(`${key ? countries.find((region) => region.key === key).name : `${group.name} (World Bank group)`}: ${row.join(', ') || 'no figures'}`);
      for (const footnote of new Set(shown.map((one) => notes[one]?.footnote).filter(Boolean))) lines.push(`  Note, ${shown.filter((one) => notes[one]?.footnote === footnote).join(', ')}: ${footnote}`);
    }
    if (missed.length) lines.push('', `Not recognized: ${missed.join(', ')}. Check them with find_regions.`);
  } else {
    const shown = check(year) || openingYear({ years, values }), names = new Map(countries.map((region) => [region.key, region.name]));
    const rows = Object.entries(values).filter(([, byYear]) => byYear[shown] != null).sort(([, a], [, b]) => b[shown] - a[shown]);
    lines.push(`${shown}, ${rows.length} countries, highest first. Data for ${years[0]} to ${years.at(-1)}.`, ...rows.map(([key, byYear], i) => `${i + 1}. ${names.get(key) || key}: ${formatNumber(byYear[shown])}`));
  }
  lines.push('', `Source: ${source.source || 'World Bank: World Development Indicators'}. Providers: ${String(source.sourceOrganization).replace(/\.+$/, '')}. Retrieved ${source.retrievedAt.slice(0, 10)}. ${source.license}. ${source.url || ''}`.trim(), 'Missing years and countries have no figure at the source.');
  return lines.join('\n');
}

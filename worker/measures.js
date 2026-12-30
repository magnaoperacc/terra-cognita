import { searchMeasures, expandCatalog } from '../src/measures/catalog.js';
import { FEATURED, PROVIDERS, isBundled } from '../src/measures/featured.js';
import { measureParts } from '../src/measures/names.js';
import { unSeries } from '../src/measures/un.js';
import { fetchWorldBankMeasure } from '../src/measures/worldBank.js';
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

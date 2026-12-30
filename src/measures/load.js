import { isStandalone } from '../exportedMap.js';
import { indicatorSeries } from '../worldBank.js';
import { loadWorldBank } from '../worldBankCache.js';
import { expandCatalog } from './catalog.js';
import { isBundled } from './featured.js';
import { measureParts } from './names.js';
import { unSeries } from './un.js';
import { fetchWorldBankMeasure } from './worldBank.js';

/** Remembers an answer, and forgets a failure so that it can be tried again. */
const once = (load) => {
  const kept = new Map();
  return (key = '') => {
    if (!kept.has(key)) kept.set(key, load(key).catch((error) => { kept.delete(key); throw error; }));
    return kept.get(key);
  };
};
async function file(path) {
  if (isStandalone) throw new Error('This file holds only the four World Bank measures. Open Terra Cognita online for the rest.');
  const response = await fetch(`data/measures/${path}`).catch(() => null);
  if (!response?.ok || !/json/.test(response.headers.get('content-type') || 'json')) throw new Error('Those figures could not be loaded. Check your connection and try again.');
  return response.json();
}

const files = once(file);
const unFile = (id) => files(`un/${measureParts(id).file}.json`);
export const loadCatalog = once(async () => {
  const [wb, un] = await Promise.all([files('world-bank.json'), files('un.json')]);
  return { measures: expandCatalog({ wb, un }), countries: wb.countries };
});

const live = once(async (id) => {
  const { measures, countries } = await loadCatalog(), entry = measures.find((one) => one.id === id);
  if (!entry) throw new Error('That measure is not in the catalog.');
  return fetchWorldBankMeasure(entry, countries);
});

/** Any measure by its id, as `{ label, years, values, source }`. */
export async function loadMeasure(id) {
  if (isBundled(id)) return indicatorSeries((await loadWorldBank()).indicators[id]);
  const { provider, split } = measureParts(id);
  return provider === 'un' ? unSeries(await unFile(id), split) : live(id);
}

/** The ways a UN series is split, such as by sex: [{ value: id, label }]. */
export async function loadSplits(id) {
  const { provider, base } = measureParts(id);
  if (provider !== 'un') return [];
  return (await unFile(id)).splits.map((split, i) => ({ value: i ? `${base}~${i}` : base, label: split.name }));
}

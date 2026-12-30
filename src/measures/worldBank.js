// World Bank measures outside the bundled four, asked for when one is picked.
import { foldName } from '../regionNames.js';
import { WB_API, WB_TERMS } from '../worldBank.js';
import { labelOf, splitUnit } from './names.js';

export const worldBankUrl = (entry, rest = '') => `${WB_API}country/all/indicator/${encodeURIComponent(entry.id)}?source=${entry.sourceId}&format=json${rest}`;

/** Some databases give ISO codes, some put them elsewhere, and some give only a name. */
export function countryFinder(countries) {
  const byId = new Map();
  for (const [id, iso2, name] of countries) for (const one of [id, iso2, foldName(name)]) byId.set(one, id);
  return (row) => byId.get(row.countryiso3code) || byId.get(row.country?.id) || (row.countryiso3code || row.country?.id ? null : byId.get(foldName(row.country?.value || ''))) || null;
}

/** Years as published: no blanks filled, no groups of countries, nothing later than this year. */
export function worldBankSeries(entry, answer, info, countries, retrievedAt = new Date().toISOString()) {
  const find = countryFinder(countries), values = {}, notes = {}, years = new Set(), thisYear = retrievedAt.slice(0, 4);
  for (const row of answer?.[1] || []) {
    if (typeof row.value !== 'number' || !Number.isFinite(row.value) || !/^\d{4}$/.test(row.date) || row.date > thisYear) continue;
    const key = find(row);
    if (!key) continue;
    (values[key] ||= {})[row.date] = row.value;
    years.add(row.date);
    if (row.obs_status || row.footnote) (notes[key] ||= {})[row.date] = { status: row.obs_status || '', footnote: row.footnote || '' };
  }
  if (!years.size) throw new Error(`The World Bank has no yearly figures by country for “${entry.name}”.`);
  const { title, unit } = splitUnit(entry.name), sorted = [...years].sort();
  return {
    label: labelOf(title, unit), years: sorted, values,
    source: {
      kind: 'world-bank', code: entry.id, name: title, title, unit, dimension: unit || entry.id, definition: info?.sourceNote || '', sourceOrganization: info?.sourceOrganization || entry.source,
      source: `World Bank: ${entry.source}`, license: entry.license, termsUrl: WB_TERMS, url: `https://data.worldbank.org/indicator/${entry.id}`, apiUrl: worldBankUrl(entry),
      licenseCaveat: 'World Bank dataset terms apply. Attribute the World Bank and the listed data providers. No endorsement or warranty.',
      retrievedAt, lastUpdated: answer[0]?.lastupdated || '', years: sorted, latestYear: sorted.at(-1), notes
    }
  };
}

export async function fetchWorldBankMeasure(entry, countries, { fetcher = fetch, tries = 2, timeout = 40000 } = {}) {
  const ask = async (url) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetcher(url, { signal: AbortSignal.timeout(timeout) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
      } catch (error) {
        if (attempt >= tries || error.message === 'HTTP 400') throw new Error('The World Bank did not answer. Check your connection, or try again in a moment.', { cause: error });
      }
    }
  };
  // Some databases refuse a request for footnotes, so those go without.
  let notes = '&footnote=y';
  const page = (n) => ask(worldBankUrl(entry, `${notes}&per_page=20000&page=${n}`)).catch((error) => {
    if (!notes || error.cause?.message !== 'HTTP 400') throw error;
    notes = '';
    return page(n);
  });
  // The description is worth having, and the map is worth having without it.
  const [first, info] = await Promise.all([page(1), ask(`${WB_API}indicator/${encodeURIComponent(entry.id)}?source=${entry.sourceId}&format=json`).catch(() => null)]);
  const rows = [...(first?.[1] || [])];
  for (let n = 2; n <= Math.min(20, Number(first?.[0]?.pages) || 1); n++) rows.push(...((await page(n))?.[1] || []));
  return worldBankSeries(entry, [first?.[0], rows], info?.[1]?.[0], countries);
}

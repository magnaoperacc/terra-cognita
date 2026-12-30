// The slices of map data the MCP server needs, written into the hosted build as
// dist/mcp-data/. The full files cost far too much CPU to read on every request.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeDataset, toRegions } from '../src/geo.js';
import { DATA_FILES } from '../src/datasets.js';
import { focusBounds } from '../src/focus.js';
import { buildMatcher } from '../src/parsers.js';
import { countryInsightIndex, countryObservation } from '../src/countryInsights.js';
import { indicatorSeries, validateWBSnapshot } from '../src/worldBank.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = async (name) => JSON.parse(await readFile(resolve(root, 'public', DATA_FILES[name]), 'utf8'));
const tenth = (n) => Math.round(n * 10) / 10;

/** Names and codes for matching, plus each subdivision's extent for framing. */
async function regionIndex(detail) {
  const regions = toRegions(decodeDataset(await load(detail)), detail);
  const match = buildMatcher(regions);
  return regions.map(({ feature, admin, aliases, alias_codes, ...rest }) => {
    // The friendliest code that means exactly this region; some ISO codes are shared.
    const region = {
      ...rest,
      // Empty fields would be a quarter of the file.
      ...(admin && admin !== rest.key && admin !== rest.iso ? { admin } : {}),
      ...(aliases.length ? { aliases } : {}), ...(alias_codes.length ? { alias_codes } : {}),
      uniqueCode: [rest.iso, rest.key].find((code) => code && match(code) === rest.key) || rest.key
    };
    if (detail === 'countries') return region;
    const box = focusBounds(feature);
    return { ...region, countryName: feature.properties.admin || '', bounds: box && [box.west, box.south, box.east, box.north].map(tenth) };
  });
}

/** The country guides in Explore, with each country's latest figures and the World Bank's groups. */
function guides(profiles, snapshot, countries) {
  const indicators = countryInsightIndex(snapshot);
  const groups = snapshot.countries.filter((country) => country.region.id === 'NA');
  return {
    retrievedAt: { profiles: profiles.retrievedAt, figures: snapshot.retrievedAt },
    countries: Object.fromEntries(countries.map(({ key }) => {
      const { description, capital, exports, exportsNote, wikipediaTitle } = profiles.profiles[key] || {};
      return [key, { description, capital, exports, exportsNote, wikipediaTitle, figures: Object.fromEntries(indicators.map((indicator) => {
        const { value, year, rank, total } = countryObservation(indicator, key);
        return [indicator.code, value == null ? null : { value, year, rank, total }];
      })) }];
    })),
    groups: Object.fromEntries(groups.map(({ id, name }) => [id, { name, values: Object.fromEntries(Object.values(snapshot.indicators).map((indicator) =>
      [indicator.code, Object.fromEntries(indicator.observations.filter((row) => row.country === id && row.value != null).map((row) => [row.year, row.value]))])) }]))
  };
}

/** States of 1900 to 2026 that no longer exist, with every name they go by and the spans of years they are drawn. */
async function formerStateIndex() {
  const { states, years } = await load('borders'), drawn = new Map();
  for (const year of Object.keys(years).map(Number).sort((a, b) => a - b)) for (const i of years[year]) {
    const spans = drawn.get(states[i][0]) || drawn.set(states[i][0], []).get(states[i][0]), last = spans.at(-1);
    if (last && last[1] >= year - 1) last[1] = year; else spans.push([year, year]);
  }
  const names = JSON.parse(await readFile(resolve(root, 'src/borders/former-states.json'), 'utf8'));
  return names.filter(([key]) => drawn.has(key)).map(([key, ...all]) => ({ key, names: all, years: drawn.get(key) }));
}

/** file name → contents */
export async function mcpData() {
  const files = {};
  for (const detail of ['countries', 'provinces']) files[`${detail}.json`] = await regionIndex(detail);
  files['former-states.json'] = await formerStateIndex();
  const snapshot = validateWBSnapshot(await load('world-bank-wdi'));
  files['measures.json'] = Object.values(snapshot.indicators).map(({ code, title, unit, definition, years, latestYear, source, retrievedAt }) =>
    ({ code, title, unit, definition, firstYear: years[0], latestYear, source, retrievedAt }));
  files['guides.json'] = guides(await load('country-profiles'), snapshot, files['countries.json']);
  for (const indicator of Object.values(snapshot.indicators)) files[`${indicator.code}.json`] = indicatorSeries(indicator);
  return files;
}

export function mcpDataPlugin() {
  let outDir;
  return {
    name: 'mcp-data',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir, 'mcp-data'); },
    async closeBundle() {
      await mkdir(outDir, { recursive: true });
      for (const [name, value] of Object.entries(await mcpData())) await writeFile(join(outDir, name), JSON.stringify(value));
    }
  };
}

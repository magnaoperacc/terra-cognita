import { labelOf } from './names.js';

/** One split of a stored UN series, as the timeline series the rest of the app uses. */
export function unSeries(file, split = 0) {
  const part = file.splits[split];
  if (!part) throw new Error(`There is no such split of ${file.id}.`);
  const values = {}, notes = {};
  for (const [key, row] of Object.entries(part.values)) {
    row.forEach((value, i) => { if (value != null) (values[key] ||= {})[part.years[i]] = value; });
  }
  for (const [key, years] of Object.entries(part.bounds || {})) {
    notes[key] = Object.fromEntries(Object.entries(years).map(([year, text]) => [year, { status: '', footnote: `Published as ${text}` }]));
  }
  // A series whose first split is not a plain total has to say what it shows.
  const title = split || file.showFirst ? `${file.title}: ${part.name}` : file.title;
  const { splits: _splits, showFirst: _showFirst, providers, publisher, ...rest } = file;
  return {
    label: labelOf(title, file.unit), years: part.years, values,
    source: { ...rest, kind: 'united-nations', code: split ? `${file.id}~${split}` : file.id, name: title, title, source: publisher, sourceOrganization: providers,
      dimension: file.unit || file.id, years: part.years, latestYear: part.years.at(-1), notes }
  };
}

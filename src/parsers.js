import { normalizePoints } from './points.js';
// CSV import/export for region data. Geography is always the built-in Natural
// Earth data and is never accepted from user input.

export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted) {
      if (c === '\r' || c === '\n') break;
      if (Object.hasOwn(counts, c)) counts[c]++;
    }
  }
  const delimiter = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const rows = [];
  let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === delimiter) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

/** Name / ISO / admin-code lookup shared by every CSV importer. */
export function buildMatcher(regions) {
  const byName = new Map(), byCode = new Map();
  const aliases = new Map();
  const alias = (text, key) => {
    if (!text) return;
    const name = String(text).trim().toLowerCase();
    aliases.set(name, aliases.has(name) && aliases.get(name) !== key ? null : key);
  };
  for (const r of regions) {
    byName.set(r.name.toLowerCase(), r.key);
    if (r.iso) byCode.set(r.iso.toLowerCase(), r.key);
    if (r.admin) byCode.set(r.admin.toLowerCase(), r.key);
    byCode.set(r.key.toLowerCase(), r.key);
    if (r.qid) byCode.set(r.qid.toLowerCase(), r.key);
    for (const name of [r.name_local, ...(r.aliases || []), ...(r.alias_codes || [])]) alias(name, r.key);
  }
  // Codes win over names, so "Georgia" the country never shadows a state code.
  return (id) => {
    const k = String(id).trim().toLowerCase();
    return byCode.get(k) ?? byName.get(k) ?? aliases.get(k) ?? null;
  };
}

/**
 * CSV → region data patch. First column matches region name or ISO/admin code;
 * a color-ish column sets fill; every other column becomes a data field.
 */
export function csvToData(text, regions) {
  const rows = parseCSV(text).map((row) => row.map(readCSVCell));
  if (rows.length < 2) throw new Error('CSV needs a header row plus at least one data row.');
  const header = rows[0];
  const latCol = header.findIndex((h) => /^(lat|latitude)$/i.test(h.trim()));
  const lngCol = header.findIndex((h) => /^(lng|lon|longitude)$/i.test(h.trim()));
  if (latCol >= 0 && lngCol >= 0) {
    const column = (pattern) => header.findIndex((h) => pattern.test(h.trim()));
    const nameCol = column(/^(name|label|id)$/i), sizeCol = column(/^(size|radius)$/i), colorCol = column(/^(color|colour|fill|hex)$/i);
    const points = normalizePoints(rows.slice(1).map((row, index) => ({
      id: `point-${index}`, name: row[nameCol], lat: row[latCol], lng: row[lngCol], size: row[sizeCol], color: row[colorCol],
      fields: header.flatMap((k, c) => [latCol, lngCol, colorCol, sizeCol].includes(c) ? [] : [{ k, v: row[c] || '' }])
    })));
    return { patch: {}, points, matched: points.length, missed: rows.slice(1).filter((row) =>
      !normalizePoints([{lat:row[latCol],lng:row[lngCol]}]).length).map((row) => row[nameCol] || 'Invalid coordinates') };
  }
  const colorCol = header.findIndex((h) => /^(color|colour|fill|hex)$/i.test(h.trim()));
  const match = buildMatcher(regions);
  const patch = {};
  let matched = 0, missed = [];
  for (const row of rows.slice(1)) {
    const id = (row[0] || '').trim();
    if (!id) continue;
    const key = match(id);
    if (!key) { missed.push(id); continue; }
    matched++;
    const entry = patch[key] || { fields: [] };
    for (let c = 1; c < header.length; c++) {
      const v = (row[c] ?? '').trim();
      if (!v) continue;
      if (c === colorCol) entry.color = v;
      else {
        const k = header[c].trim();
        entry.fields = [...entry.fields.filter((field) => field.k !== k), { k, v }];
      }
    }
    patch[key] = entry;
  }
  return { patch, matched, missed };
}

/** Compose imports by field name, retaining manual fills unless supplied. */
export function mergeDataPatch(data, patch) {
  const merged = { ...data };
  let newFields = 0;
  for (const [key, entry] of Object.entries(patch)) {
    const previous = data[key] || {};
    const fields = new Map((previous.fields || []).map((field) => [field.k, field]));
    for (const field of entry.fields || []) {
      if (!fields.has(field.k)) newFields++;
      fields.set(field.k, field);
    }
    merged[key] = { ...previous, ...entry, fields: [...fields.values()] };
  }
  return { data: merged, newFields };
}

// --- timeline CSVs -----------------------------------------------------------
// Wide format: region code down the first column, year across the top row, the
// value for that region in that year in the crossing cell.
//
//   Population,2019,2020,2021
//   USA,328.3,331.5,332.0
//   CAN,37.6,38.0,38.2

const YEAR_HEADER = /^-?\d{4}$/;

function yearCells(header) {
  return header.slice(1)
    .map((h, i) => ({ year: String(h ?? '').trim(), column: i + 1 }))
    .filter((c) => YEAR_HEADER.test(c.year));
}

/** True when a CSV's header row is mostly four-digit years. */
export function isTimelineCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2 || rows[0].length < 3) return false;
  const columns = rows[0].length - 1;
  return yearCells(rows[0]).length >= 2 && yearCells(rows[0]).length / columns >= 0.6;
}

// The top-left cell names the series — but real-world exports put "Country Code"
// or "Region name" there, which would end up as the legend's title. Anything
// that only identifies the row is treated as unnamed.
const GENERIC_HEADER = /^(codes?|regions?|country|countries|states?|provinces?|subdivisions?|divisions?|names?|id|iso|iso2|iso3|key|area|geo|location|entity)$/i;
const GENERIC_PHRASE = /\b(code|name|id|iso|key|abbreviation)\b/i;

function isGenericHeader(text) {
  return !text || GENERIC_HEADER.test(text) || GENERIC_PHRASE.test(text);
}

/**
 * Wide year CSV → timeline. Values stay raw strings so the choropleth's own
 * number parsing ("1.2M", "18%", "(3,200)") applies exactly as it does to
 * hand-entered fields.
 */
export function csvToTimeline(text, regions, regionsForYear) {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('Timeline CSV needs a header row plus at least one region row.');
  const cells = yearCells(rows[0]);
  if (cells.length < 2) throw new Error('Timeline CSV needs at least two year columns in the top row.');
  const first = String(rows[0][0] ?? '').trim();
  const label = isGenericHeader(first) ? 'Value' : first;
  const match = buildMatcher(regions);
  const years = cells.map((c) => c.year);
  const matchers = regionsForYear ? new Map(years.map(year => [year, buildMatcher(regionsForYear(year))])) : null;
  const values = {};
  let matched = 0;
  const missed = [];
  for (const row of rows.slice(1)) {
    const id = (row[0] || '').trim();
    if (!id) continue;
    const key = match(id);
    if (!key && !matchers) { missed.push(id); continue; }
    let any = false;
    for (const c of cells) {
      const v = (row[c.column] ?? '').trim();
      if (!v) continue;
      const owner = matchers ? matchers.get(c.year)(id) : key;
      if (!owner) { missed.push(`${id} (${c.year})`); continue; }
      const byYear = values[owner] || (values[owner] = {});
      byYear[c.year] = v;
      any = true;
    }
    if (any) matched++;
  }
  return { label, years, values, matched, missed };
}

// --- example / template CSVs --------------------------------------------------

// Spreadsheets run cells that start with =, +, - or @. Such cells get a leading
// apostrophe. Some spreadsheets also split on semicolons, tabs or line breaks
// inside a value, so the text after one of those is protected the same way.
// A plain signed number is harmless and stays numeric. Values that already carry
// an apostrophe get one more, which lets readCSVCell undo this exactly.
const PLAIN_NUMBER = /^ *[+-]?(?:\d[\d,]*(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?%? *$/i;

export const csvCell = (value) => {
  let text = String(value);
  if (!PLAIN_NUMBER.test(text)) {
    if (/^'*(?:[\t\r\n]|\s*[=+\-@])/.test(text)) text = `'${text}`;
    text = text.replace(/(\r\n|[;\t\r\n])(?='*(?:[^\S\t\r\n]|")*[=+\-@])/g, "$1'");
  }
  return /[",;\t\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Removes the apostrophes csvCell added, from a cell parseCSV has already unquoted. */
const readCSVCell = (text) => text
  .replace(/(\r\n|[;\t\r\n])'(?='*(?:[^\S\t\r\n]|")*[=+\-@])/g, '$1')
  .replace(/^'(?='*(?:[\t\r\n]|\s*[=+\-@]))/, '');

const esc = (v) => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/**
 * One row per region, each carrying the friendliest code that still round-trips
 * back to that exact region through the importer's own matcher. ISO 3166-2 is
 * preferred, but it is not unique across Natural Earth's admin-1 set (95 of the
 * 4,599 subdivisions share or lack one), so an ambiguous code falls back to the
 * internal key rather than quietly pointing two rows at one region.
 */
function templateRows(regions, detail) {
  const match = buildMatcher(regions);
  return regions
    .map((r) => {
      const code = [r.qid, r.iso, r.admin, r.key].find((c) => c && match(c) === r.key) || r.key;
      return {
        code,
        name: r.name,
        country: detail === 'provinces' ? (r.feature?.properties?.admin || '') : ''
      };
    })
    .sort((a, b) => a.country.localeCompare(b.country) || a.code.localeCompare(b.code));
}

/** One row per region: its code, its name, and an empty value column to fill. */
export function codesTemplateCSV(regions, detail) {
  const province = detail === 'provinces';
  const header = province ? ['code', 'name', 'country', 'value'] : ['code', 'name', 'value'];
  const lines = [header.join(',')];
  for (const r of templateRows(regions, detail)) {
    lines.push((province ? [r.code, r.name, r.country, ''] : [r.code, r.name, '']).map(esc).join(','));
  }
  return lines.join('\n');
}

/** The same codes in the timeline's wide layout, with a year across the top. */
export function timelineTemplateCSV(regions, detail, years) {
  const lines = [['Value', ...years].map(esc).join(',')];
  for (const r of templateRows(regions, detail)) {
    lines.push([r.code, ...years.map(() => '')].map(esc).join(','));
  }
  return lines.join('\n');
}

export function dataToCSV(data, regions) {
  const keys = new Set();
  Object.values(data).forEach((d) => (d.fields || []).forEach((f) => keys.add(f.k)));
  const cols = ['region', 'color', ...keys];
  const byKey = new Map(regions.map((r) => [r.key, r]));
  const lines = [cols.map(csvCell).join(',')];
  for (const [key, d] of Object.entries(data)) {
    const r = byKey.get(key);
    const row = [r ? (r.iso || r.name) : key, d.color || ''];
    for (const k of keys) row.push((d.fields || []).find((f) => f.k === k)?.v || '');
    lines.push(row.map(csvCell).join(','));
  }
  return lines.join('\n');
}

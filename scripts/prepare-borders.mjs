#!/usr/bin/env node
/**
 * Cut the borders of 1900 onwards out of Terra Historica's packed atlas.
 *
 *   node scripts/prepare-borders.mjs ../terra-historica
 *
 * Outlines are copied point for point, never simplified again. Each state gets
 * the key that imported rows use: a present-day country's code, or `past:…` for
 * a state that no longer exists. data/borders/identities.json decides which.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packOutlines, readOutlines } from '../src/borders/outlines.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
if (!source) { console.error('Usage: prepare-borders.mjs <path to terra-historica>'); process.exit(1); }
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const topology = read(resolve(source, 'public/data/atlas/world_topology.json'));
const meta = read(resolve(source, 'public/data/atlas/atlas_metadata.json'));
const identities = read(resolve(root, 'data/borders/identities.json'));
const FROM = 1900, TO = meta.end_year;

// "slug" or "slug@from-to" → the key it takes. A slug is an atlas id without its hash.
const rules = new Map();
const add = (key, spec) => {
  const [slug, span] = spec.split('@');
  const [from, to] = span ? span.split('-').map(Number) : [FROM, TO];
  rules.set(slug, [...(rules.get(slug) || []), { key, from, to: to || TO, used: false }]);
};
for (const [code, specs] of Object.entries(identities.countries)) specs.forEach((spec) => add(code, spec));
for (const [id, { states }] of Object.entries(identities.past)) states.forEach((spec) => add(`past:${id}`, spec));

const slugOf = (eid) => eid.replace(/-[0-9a-f]{6}$/, '');
const states = [], stateIndex = new Map(), years = {}, former = new Map(), shapes = new Map(), unlinked = new Set();
for (const [id, { names }] of Object.entries(identities.past)) former.set(`past:${id}`, new Set(names));

for (let year = FROM; year <= TO; year++) {
  const taken = new Set();
  // The metadata lists the largest first, so where two atlas entries are one
  // country in the same year, the larger is the country.
  const list = meta.years[year].slices.map((id) => meta.slices[id]).sort((a, b) => b.area - a.area);
  years[year] = [];
  for (const slice of list) {
    const slug = slugOf(slice.eid), rule = rules.get(slug)?.find((r) => year >= r.from && year <= r.to);
    const eras = meta.entities[slice.eid].eras;
    const era = eras.find((e) => year >= e[0] && year <= e[1]) || eras.at(-1);
    let key = rule?.key, name = key?.startsWith('past:') ? identities.past[key.slice(5)].names[0] : '';
    if (rule) rule.used = true;
    if (!key || taken.has(key)) {
      if (!key) unlinked.add(slug);
      key = `past:${slug}`; name = era[2];
      if (!former.has(key)) former.set(key, new Set());
      former.get(key).add(name);
    }
    if (taken.has(key)) throw new Error(`${key} is on the map twice in ${year}`);
    taken.add(key);
    if (!shapes.has(slice.shape)) shapes.set(slice.shape, shapes.size);
    const state = [key, name, shapes.get(slice.shape), ...slice.pt], id = state.join('|');
    if (!stateIndex.has(id)) stateIndex.set(id, states.push(state) - 1);
    years[year].push(stateIndex.get(id));
  }
}
const unused = [...rules].flatMap(([slug, list]) => list.filter((r) => !r.used).map((r) => `${slug} → ${r.key}`));
if (unused.length) throw new Error(`Never on the map: ${unused.join(', ')}`);

// Keep only the arcs these outlines use, renumbered in their old order so runs stay short.
const shapeOf = readOutlines(topology.outlines);
const wanted = [...shapes].map(([shape, id]) => ({ ...shapeOf(shape), id }));
const used = new Set();
const visit = (arcs) => { for (const a of arcs) if (Array.isArray(a)) visit(a); else used.add(a < 0 ? ~a : a); };
wanted.forEach((g) => visit(g.arcs));
const order = [...used].sort((a, b) => a - b), renumber = new Map(order.map((a, i) => [a, i]));
const move = (arcs) => arcs.map((a) => (Array.isArray(a) ? move(a) : a < 0 ? ~renumber.get(~a) : renumber.get(a)));
const out = {
  topology: {
    type: 'Topology', transform: topology.transform, objects: {},
    arcs: order.map((a) => topology.arcs[a]), inland: order.map((a) => topology.inland[a]).join(''),
    outlines: packOutlines(wanted.map((g) => ({ ...g, arcs: move(g.arcs) })))
  },
  states, years
};
const text = JSON.stringify(out);
writeFileSync(resolve(root, 'public/data/borders/since-1900.json'), text);
writeFileSync(resolve(root, 'src/borders/former-states.json'),
  `[\n${[...former].map(([key, names]) => JSON.stringify([key, ...names])).sort().join(',\n')}\n]\n`);
console.log(`${(text.length / 1e6).toFixed(1)} MB, ${states.length} outlines in use, ${shapes.size} shapes, ${order.length} arcs`);
console.log('Kept under their own names:', [...unlinked].sort().join(', '));

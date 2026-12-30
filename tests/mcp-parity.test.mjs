// What an assistant can do beyond a plain map: every setting the app has, the
// map shown beside the chat, the logo, country guides and files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { mcpData } from '../scripts/mcp-data.mjs';
import { decodeState, encodeState, sanitizePayload } from '../src/share.js';
import { showsBorders } from '../src/workspace.js';
import { budgetBinding } from './cloudflare.mjs';

const { default: worker } = await import('../worker/index.js');
const { BUDGET } = await import('../worker/budget.js');
console.warn = () => {};

const ORIGIN = 'https://maps.example', files = await mcpData(), stored = new Map(), rendered = [];
const env = {
  ASSETS: { fetch: async (request) => {
    const path = new URL(request.url).pathname;
    return path.startsWith('/data/measures/') ? new Response(await readFile(new URL(`../public${path}`, import.meta.url)), { headers: { 'content-type': 'application/json' } }) : Response.json(files[path.replace('/mcp-data/', '')]);
  } },
  MAPS: {
    async put(id, value, options) { stored.set(id, { value, metadata: options.metadata, ttl: options.expirationTtl }); },
    async getWithMetadata(id) { return stored.get(id) || { value: null, metadata: null }; }
  },
  BUDGET: await budgetBinding(),
  RENDER: async (_env, url, options) => {
    rendered.push({ url, options });
    const extension = { jpeg: 'jpg', pixel: 'png' }[options.format] || options.format;
    return { name: `My map.${extension}`, bytes: new Uint8Array([1, 2, 3]).buffer, preview: options.format === 'png' ? 'AAAA' : null, view: 'map' };
  }
};
const send = (path, init) => worker.fetch(new Request(`${ORIGIN}${path}`, init), env, { waitUntil() {} });
const client = new Client({ name: 'test', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), { fetch: (url, init) => worker.fetch(new Request(url, init), env, { waitUntil() {} }) }));
const call = async (name, args = {}) => { const result = await client.callTool({ name, arguments: args }); return { ...result, text: result.content[0].text }; };
const open = async (url) => decodeState((await (await send(`/api/maps/${url.split('#m=')[1]}`)).json()).state);
const make = async (args, tool = 'create_map') => {
  const result = await call(tool, tool === 'create_map' ? { title: 'T', source: 'S', ...args } : args);
  assert(!result.isError, result.text);
  return { ...result, url: result.structuredContent.url, map: await open(result.structuredContent.url) };
};
const refuse = async (args, pattern, tool = 'create_map') => { const { isError, text } = await call(tool, tool === 'create_map' ? { title: 'T', ...args } : args); assert(isError, text); assert.match(text, pattern); };
const csv = 'c,GDP,People\nFrance,10,2\nSpain,20,5\nItaly,30,3', yearly = 'Population,2020,2021,2022\nFrance,1,2,4\nSpain,2,3,9\nItaly,5,6,7';

{
  const info = client.getServerVersion(), [inline, hosted] = info.icons;
  assert.match(inline.src, /^data:image\/png;base64,/); assert(inline.src.length * 0.75 < 10_000);
  assert(JSON.stringify(info).length < 16_000, 'Claude drops all of it past this');
  assert.equal(hosted.src, `${ORIGIN}/logo-256.png`);
  const png = readFileSync(new URL('../public/logo-256.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 256); assert(png.length <= 10_240, 'ChatGPT\'s form takes at most 10 KB');
  console.log('PASS the server sends its logo');
}
{
  const { tools } = await client.listTools();
  for (const name of ['create_map', 'update_map']) assert.equal(tools.find((tool) => tool.name === name)._meta.ui.resourceUri, 'ui://terra-cognita/map.html');
  const { contents: [page] } = await client.readResource({ uri: 'ui://terra-cognita/map.html' });
  assert.equal(page.mimeType, 'text/html;profile=mcp-app');
  assert.equal(page._meta.ui.preferredDisplayMode, 'fullscreen'); assert.equal(page._meta['openai/ui'].preferredDisplayMode, 'fullscreen');
  assert.deepEqual(page._meta.ui.csp, { connectDomains: [ORIGIN], resourceDomains: [ORIGIN] });
  assert(page.text.includes(ORIGIN)); assert.equal(page.text.match(/<\/script>/g).length, 1, 'nothing in the script closes it');
  const { url } = await make({ csv }), response = await send(`/api/maps/${url.split('#m=')[1]}`);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.match(client.getInstructions(), /open the link there/);
  console.log('PASS the map opens beside the chat');
}
{
  const { map } = await make({ csv, theme: 'dark', map_colors: { water: '#001122' }, layers: { rivers: true, lakes: false, grid: true }, rotation: 0.6, view: 'globe', show_numbers: true, short_numbers: false, author: 'Ada', date: '2026-12-30' });
  assert.equal(map.themePreference, 'dark'); assert.deepEqual(map.mapColors, { water: '#001122', land: null, border: null });
  assert.deepEqual(map.layers, { rivers: true, lakes: false, graticule: true }); assert.equal(map.rotationsPerMinute, 0.6);
  assert.equal(map.timeline.showValues, true); assert.equal(map.timeline.compactValues, false); assert.equal(map.meta.author, 'Ada'); assert.equal(map.meta.date, '2026-12-30');
  const plain = (await make({ csv })).map;
  assert.deepEqual(plain.layers, { rivers: false, lakes: true, graticule: false }); assert.equal(plain.viewOnly, true); assert.equal(plain.timeline.showValues, false);
  assert.equal((await make({ csv, editable: true })).map.viewOnly, undefined);
  const timed = (await make({ csv: yearly, seconds_per_frame: 0.5, lock_scale: false, hide_timeline: true })).map;
  assert.equal(timed.timeline.secondsPerFrame, 0.5); assert.equal(timed.timeline.lockScale, false); assert.equal(timed.staticTimeline, true);
  await refuse({ csv: yearly, hide_timeline: true, editable: true }, /view-only/);
  console.log('PASS the look of a map');
}
{
  const { map, text, url } = await make({ csv: yearly, more_csv: ['Cars,2021,2022\nFrance,7,8\nSpain,1,2\nAtlantis,1,1'], color_by: 'Cars' });
  assert.deepEqual(Object.keys(map.timeline.series), ['Population', 'Cars']); assert.equal(map.timeline.label, 'Cars'); assert.deepEqual(map.timeline.years, ['2021', '2022']); assert.equal(map.frameIndex, 1);
  assert.equal(map.choropleth.field, 'Cars'); assert.match(text, /Atlantis/); assert.match(text, /switch between: Population, Cars/);
  assert.equal((await make({ map: url, color_by: 'Population', year: 2020 }, 'update_map')).map.frameIndex, undefined);
  await refuse({ csv, more_csv: [yearly] }, /yearly/); await refuse({ csv: yearly, more_csv: [yearly] }, /different from the others/);
  await refuse({ csv: yearly, more_csv: [`X,2020,2021\n${'France,1,2'.padEnd(999_985)}`] }, /at most 1 MB/);
  console.log('PASS several yearly measures in one map');
}
{
  // "Changing borders": each year drawn with the borders of that year.
  const cold = 'Population,1980,1991,2000\nUSSR,265,290,\nRussia,139,148,147\nFrance,55,58,61\nEast Germany,17,,';
  const drawn = await make({ csv: cold, historical_borders: true, focus: 'Soviet Union', place_colors: { 'East Germany': '#ff0000' }, year: 1980 });
  assert.equal(drawn.map.timeline.borders, true); assert.equal(showsBorders(drawn.map), true); assert.equal(drawn.map.detail, 'countries');
  assert.deepEqual(drawn.map.timeline.values['past:soviet-union'], { 1980: '265', 1991: '290' }); assert.equal(drawn.map.data['past:east-germany'].color, '#ff0000');
  assert.equal(drawn.map.focus.key, 'past:soviet-union'); assert.equal(drawn.map.focus.name, 'Soviet Union');
  assert.match(drawn.text, /borders of (that|each) year/); assert.match(drawn.text, /2 former states/); assert.doesNotMatch(drawn.text, /Not recognized/);
  const alone = (await make({ csv: 'Steel,1950,1960\nUSSR,27,65\nCzechoslovakia,3,7', historical_borders: true })).map;
  assert.equal(Object.keys(alone.timeline.values).length, 2, 'a timeline of former states alone');
  // Off by default, as in the app, but never silently.
  const plain = await make({ csv: cold });
  assert.notEqual(plain.map.timeline.borders, true); assert.match(plain.text, /USSR, East Germany[^\n]*historical_borders/);
  const on = await make({ map: plain.url, historical_borders: true }, 'update_map'); assert.equal(on.map.timeline.borders, true); assert.match(on.text, /2 former states/);
  assert.equal((await make({ map: on.url, csv: yearly }, 'update_map')).map.timeline.borders, true, 'newer numbers keep the borders');
  assert.notEqual((await make({ map: on.url, csv }, 'update_map')).map.timeline.borders, true, 'data without years drops them');
  assert.notEqual((await make({ map: on.url, remove: ['historical_borders'] }, 'update_map')).map.timeline.borders, true);
  const more = (await make({ csv: cold, more_csv: ['Cars,1980,1991\nYugoslavia,1,2'], historical_borders: true })).map;
  assert(more.timeline.series.Cars.values['past:yugoslavia']);

  const bank = (await make({ measure: 'SP.POP.TOTL', from_year: 1960, to_year: 2000, historical_borders: true })).map;
  assert.equal(showsBorders(bank), true); assert.equal(bank.sources.series[bank.timeline.label].kind, 'world-bank', 'its credit stays');
  assert.equal(showsBorders((await make({ measure: 'NY.GDP.MKTP.CD', compare_with: 'SP.POP.TOTL', comparison: 'calculate', from_year: 1990, to_year: 1992, historical_borders: true })).map), true);
  await refuse({ measure: 'NY.GDP.MKTP.CD', compare_with: 'SP.POP.TOTL', historical_borders: true }, /historical_borders.*comparison/s);
  await refuse({ csv, historical_borders: true }, /historical_borders needs years/); await refuse({ csv: 'P,1800,1810\nFrance,1,2\nSpain,2,3', historical_borders: true }, /1900 to 2026/);
  await refuse({ csv: 'P,2000,2001\nTexas,1,2\nOhio,2,3', historical_borders: true }, /countries/); await refuse({ csv: cold, detail: 'provinces', historical_borders: true }, /countries/);

  // Maps shared from the app, including World Bank ones from Explore.
  for (const [i, from] of [plain.map, (await make({ measure: 'SP.POP.TOTL', from_year: 1960, to_year: 1970 })).map].entries()) {
    const id = 'cd'[i].repeat(20); stored.set(id, { value: JSON.stringify({ state: await encodeState(from) }), metadata: { renewed: 9e9 } });
    const changed = (await make({ map: `${ORIGIN}/app#m=${id}`, historical_borders: true }, 'update_map')).map;
    assert.equal(showsBorders(changed), true);
    if (i === 0) assert.equal((await make({ map: `${ORIGIN}/app#m=${id}`, historical_borders: true, focus: 'USSR' }, 'update_map')).map.focus.key, 'past:soviet-union');
  }
  const { text: checked } = await call('find_regions', { names: ['USSR', 'France', 'Narnia'] }); assert.match(checked, /USSR = Soviet Union[^\n]*1920[^\n]*1990/); assert.match(checked, /Recognized 1 of 3/); assert.match(checked, /historical_borders/);
  assert.match((await call('find_regions', { former_states: true })).text, /Austria-Hungary, 1900 to 1918\n[^]*Czechoslovakia, 1919 to 1938, 1947 to 1968, 1991 to 1992/);
  const { tools } = await client.listTools(); for (const name of ['create_map', 'update_map']) assert.match(tools.find((tool) => tool.name === name).inputSchema.properties.historical_borders.description, /changing borders/i);
  console.log('PASS timelines with changing borders');
}
{
  const { map } = await make({ csv, calculated_fields: [{ name: 'Each', a: 'GDP', b: 'People', operation: 'ratio' }], color_by: 'Each' });
  assert.deepEqual(map.derived, [{ name: 'Each', a: 'GDP', b: 'People', op: 'ratio' }]); assert.equal(map.choropleth.field, 'Each'); assert.equal(map.choropleth.kind, 'numeric');
  const change = (await make({ csv: yearly, calculated_fields: [{ name: 'Growth', a: 'Population', operation: 'year_over_year' }], color_by: 'Growth' })).map;
  assert.equal(change.timeline.label, 'Population', 'the calculated name does not rename the measure'); assert.equal(change.choropleth.field, 'Growth');
  await refuse({ csv, calculated_fields: [{ name: 'X', a: 'GDP', b: 'Nope', operation: 'ratio' }] }, /"Nope", which is not a column/);
  await refuse({ csv, calculated_fields: [{ name: 'X', a: 'GDP', operation: 'year_over_year' }] }, /yearly measure/);
  await refuse({ csv, calculated_fields: [{ name: 'GDP', a: 'GDP', b: 'People', operation: 'ratio' }] }, /already a column/);
  console.log('PASS calculated fields');
}
{
  const pair = { measure: 'NY.GDP.MKTP.CD', compare_with: 'SP.POP.TOTL' };
  const chart = (await make(pair)).map;
  assert.deepEqual(chart.atlas, { a: pair.measure, b: pair.compare_with, mode: 'chart', op: 'ratio' }); assert.equal(Object.keys(chart.timeline.series).length, 2); assert.equal(chart.timeline.years.length, 1);
  assert.equal(chart.destination, 'explore'); assert.match(chart.meta.source, /MKTP.*SP\.POP/s);
  assert.equal((await make({ ...pair, comparison: 'maps' })).map.atlas.mode, 'maps'); await refuse({ ...pair, comparison: 'maps', view: 'globe' }, /flat map/);
  const { map, text } = await make({ ...pair, comparison: 'calculate', from_year: 2000, to_year: 2002 });
  assert.match(map.choropleth.field, /GDP \/ Population/); assert.equal(map.timeline.label, map.choropleth.field); assert.deepEqual(map.timeline.years, ['2000', '2001', '2002']); assert.match(text, /combined into one/);
  const usa = map.timeline.values.USA['2000'], [gdp, people] = ['NY.GDP.MKTP.CD', 'SP.POP.TOTL'].map((code) => files[`${code}.json`].values.USA['2000']);
  assert(Math.abs(usa - gdp / people) < 1e-6 * usa);
  await refuse({ ...pair, comparison: 'calculate', operation: 'difference' }, /matching units/); await refuse({ csv, compare_with: 'SP.POP.TOTL' }, /works with measure/);
  console.log('PASS World Bank comparisons');
}
{
  const { map, text } = await make({ csv, place_colors: { France: '#ff0000', Narnia: '#000000' }, points_csv: 'name,latitude,longitude\nParis,48.9,2.4' });
  assert.equal(map.data.FRA.color, '#ff0000'); assert.equal(map.data.FRA.fields.length, 2); assert.equal(map.points.length, 1); assert.match(text, /Narnia/); assert.match(text, /1 point on top/);
  const painted = await make({ place_colors: { Texas: '#ff0000', Ohio: '#00ff00' } });
  assert.equal(painted.map.detail, 'provinces'); assert.equal(Object.keys(painted.map.data).length, 2); assert.match(painted.text, /2 subdivisions/);
  assert.equal((await make({ points_csv: 'name,latitude,longitude\nParis,48.9,2.4' })).map.points.length, 1);
  await refuse({ place_colors: { Narnia: '#000000' } }, /No place name was recognized/);
  console.log('PASS single places in their own color, and points on top');
}
{
  // A map shared from the app has no request beside it, only its state.
  const original = await make({ csv: yearly, colors: 'warm', view: 'globe' });
  const shared = { ...original.map, viewOnly: undefined, meta: undefined, choropleth: { ...original.map.choropleth, ramp: 'spectral', min: 1 } };
  const state = await encodeState(shared), id = 'b'.repeat(20);
  stored.set(id, { value: JSON.stringify({ state }), metadata: { renewed: 9e9 } });
  const link = `${ORIGIN}/app#m=${id}`;
  const { map, url } = await make({ map: link, title: 'New', theme: 'dark', show_numbers: true }, 'update_map');
  assert.equal(map.meta.title, 'New'); assert.equal(map.themePreference, 'dark'); assert.equal(map.timeline.showValues, true); assert.equal(map.view, 'globe'); assert.equal(map.viewOnly, undefined, 'it stays editable');
  assert.deepEqual(map.timeline.values, original.map.timeline.values); assert.deepEqual(map.choropleth, shared.choropleth, 'untouched colors stay exactly as they were');
  const again = (await make({ map: url, colors: 'blues', calculated_fields: [{ name: 'Growth', a: 'Population', operation: 'year_over_year' }], year: 2021, focus: 'France', remove: ['theme'] }, 'update_map')).map;
  assert.equal(again.choropleth.ramp, 'blues'); assert.equal(again.choropleth.min, 1); assert.equal(again.derived.length, 1); assert.equal(again.frameIndex, 1); assert.equal(again.focus.key, 'FRA'); assert.equal(again.themePreference, 'system'); assert.equal(again.meta.title, 'New');
  await refuse({ map: link, csv }, /data cannot be replaced/, 'update_map');
  console.log('PASS maps shared from the app can be changed');
}
{
  const { url } = await make({ csv, title: 'My map' }), id = url.split('#m=')[1];
  const link = (await call('export_map', { map: url, format: 'csv' })).text.split('\n')[0];
  assert.equal(link, `${ORIGIN}/api/maps/${id}.csv`);
  const data = await send(new URL(link).pathname); assert.match(await data.text(), /^region,color,GDP,People\nFRA,,10,2/); assert.match(data.headers.get('content-disposition'), /attachment.*My-map\.csv/);
  const project = sanitizePayload(await (await send(`/api/maps/${id}.json`)).json()); assert.equal(project.viewOnly, undefined); assert.equal(project.data.FRA.fields.length, 2);
  assert.match(await (await send(`/api/maps/${(await make({ measure: 'SP.POP.TOTL' })).url.split('#m=')[1]}.csv`)).text(), /SP\.POP\.TOTL,people/);
  assert.equal((await send(`/api/maps/${id}.exe`)).status, 404); assert.equal(rendered.length, 0, 'data needs no browser');

  const image = await call('export_map', { map: url, format: 'png', size: 1, legend: false });
  assert.deepEqual(rendered[0], { url: `${ORIGIN}/app?export=1#m=${id}`, options: { format: 'png', size: 1, legend: false } });
  assert.equal(image.content[1].type, 'image');
  const address = image.text.split('\n')[0]; assert.match(address, /\/api\/exports\/[a-z0-9]{20}\.png$/);
  const file = await send(new URL(address).pathname);
  assert.equal(file.headers.get('content-type'), 'image/png'); assert.equal((await file.arrayBuffer()).byteLength, 3); assert.equal([...stored.values()].at(-1).ttl, 7 * 86400);
  assert.equal((await send(new URL(address).pathname.replace('.png', '.html'))).status, 404, 'a file is only ever served as what it is');
  const page = await send(new URL((await call('export_map', { map: url, format: 'html' })).text.split('\n')[0]).pathname);
  assert.match(page.headers.get('content-disposition'), /^attachment/); assert.match(page.headers.get('content-security-policy'), /sandbox/);
  await refuse({ map: `${ORIGIN}/app#m=${'a'.repeat(20)}`, format: 'png' }, /not found/, 'export_map');
  console.log('PASS files from a map');
}
{
  const { object } = await budgetBinding(), file = (address, pool = 'web') => object.reserveExport({ pool, address, runs: 1, bytes: 1 });
  for (let i = 0; i < BUDGET.exports.address; i++) assert(await file('a'));
  assert.equal(await file('a'), false); assert(await file('b'));
  let made = 0; while (await file(`x${made}`)) made++;
  assert(made < BUDGET.exports.pool); assert(await file(null, 'claude'), 'the other pool still works');
  assert.equal(await object.reserveExport({ pool: 'claude', runs: 0, bytes: BUDGET.exports.bytes }), false, 'and their size counts too');
  assert(await object.reserve({ pool: 'web', address: 'a', bytes: 1 }), 'maps have a budget of their own');
  const now = Date.now; Date.now = () => now() + 86400000; await object.alarm(); assert.equal(object.sql.exec('SELECT * FROM exports').toArray().length, 0); Date.now = now;
  const { url } = await make({ csv }), { BUDGET: kept } = env;
  env.BUDGET = { getByName: () => ({ reserve: async () => true, reserveExport: async () => false }) };
  const before = rendered.length; await refuse({ map: url, format: 'gif' }, /No more files/, 'export_map'); assert.equal(rendered.length, before, 'a refused file never starts a browser');
  env.BUDGET = kept;
  console.log('PASS files have a daily budget');
}
{
  const france = (await call('country_guide', { place: 'France' })).text;
  assert.match(france, /Capital: Paris/); assert.match(france, /Population: [^\n]*rank \d+ of \d+/);
  const texas = (await call('country_guide', { place: 'Texas', history: true })).text; assert.match(texas, /United States/); assert.match(texas, /whole country/); assert.match(texas, /1960: \d/);
  assert.match((await call('country_guide', { place: 'World' })).text, /World \(World Bank group\)[^]*Life expectancy: 7\d/);
  await refuse({ place: 'Narnia' }, /not a country/, 'country_guide');
  console.log('PASS country guides');
}
await client.close();

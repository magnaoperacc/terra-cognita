// Terra Historica's part of the Terra Suite MCP server. Its Worker, which builds
// the maps, has tests of its own; here it is a stand-in that records its calls.
import assert from 'node:assert/strict';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { mcpData } from '../scripts/mcp-data.mjs';
import { decodeState, encodeState } from '../src/share.js';
import { budgetBinding } from './cloudflare.mjs';

const { default: worker } = await import('../worker/index.js');
console.warn = () => {};

const ORIGIN = 'https://maps.example', HISTORY = 'https://terrahistorica.magnaopera.cc', files = await mcpData(), stored = new Map(), rendered = [], calls = [];
const old = 'a'.repeat(20), made = 'b'.repeat(20), present = 'c'.repeat(20);
const states = {
  [made]: { history: true, state: await encodeState({ destination: 'history', atlasYear: 1914, data: {}, timeline: {} }) },
  [present]: { state: await encodeState({ destination: 'create', data: {}, timeline: {} }), spec: { title: 'Kept', csv: 'c,v\nFrance,1\nSpain,2' } }
};
const env = {
  ASSETS: { fetch: async (request) => Response.json(files[new URL(request.url).pathname.replace('/mcp-data/', '')]) },
  MAPS: {
    async put(id, value, options) { stored.set(id, { value, metadata: options.metadata }); },
    async getWithMetadata(id) { return stored.get(id) || { value: null, metadata: null }; }
  },
  BUDGET: await budgetBinding(),
  RENDER: async (_env, url, options) => { rendered.push({ url, options }); return { name: `map.${options.format}`, bytes: new Uint8Array([1]).buffer, preview: null, view: 'map' }; },
  HISTORICA: {
    create: async (...args) => { calls.push(['create', ...args]); return args[0].focus === 'Narnia' ? { error: 'No state called "Narnia"' } : { id: made, summary: 'Opens on 1914' }; },
    change: async (...args) => { calls.push(['change', ...args]); return { id: made, summary: 'Changed' }; },
    lookUp: async (query) => ({ text: JSON.stringify(query) }),
    events: async (query) => ({ text: `events ${JSON.stringify(query)}` }),
    read: async (id, options) => ({ text: `map ${id} ${JSON.stringify(options)}` }),
    open: async (id) => states[id] || { error: 'That map was not found.' }
  }
};
let ip = '203.0.113.9', client;
const fetch = (url, init) => { const request = new Request(url, init); request.headers.set('cf-connecting-ip', ip); return worker.fetch(request, env, { waitUntil() {} }); };
client = new Client({ name: 'test', version: '1.0.0' });
await client.connect(new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), { fetch }));
const call = async (name, args = {}) => { const result = await client.callTool({ name, arguments: args }); return { ...result, text: result.content[0].text }; };
const refuse = async (name, args, pattern) => { const { isError, text } = await call(name, args); assert(isError, text); assert.match(text, pattern); };

{
  assert.deepEqual([client.getServerVersion().name, client.getServerVersion().title], ['terra-suite', 'Terra Suite']);
  assert.match(client.getInstructions(), /Terra Cognita[^]*Terra Historica/); assert.match(client.getInstructions(), /historical_borders: true/);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name).sort(), ['country_guide', 'create_history_map', 'create_map', 'export_map', 'find_historical_events', 'find_historical_states', 'find_regions', 'list_indicators', 'read_map', 'read_measure', 'update_history_map', 'update_map']);
  for (const name of ['create_history_map', 'update_history_map']) assert.equal(tools.find((tool) => tool.name === name)._meta.ui.resourceUri, 'ui://terra-historica/map.html');
  const { contents: [page] } = await client.readResource({ uri: 'ui://terra-historica/map.html' });
  assert.deepEqual(page._meta.ui.csp, { connectDomains: [HISTORY], resourceDomains: [HISTORY] });
  for (const word of ['__TH_EXPORT__', '__TH_DATA__', 'atlas-topology', HISTORY]) assert(page.text.includes(word), word);
  assert(!page.text.includes('__TC_EXPORT__')); assert.equal(page.text.match(/<\/script>/g).length, 1);
  console.log('PASS one server, both apps');
}
{
  const { text, structuredContent } = await call('create_history_map', { title: 'T', year: 1914, color_by: 'empire' });
  assert.equal(text.split('\n')[0], `${HISTORY}/app#m=${made}`); assert.deepEqual(structuredContent, { id: made, url: `${HISTORY}/app#m=${made}`, summary: 'Opens on 1914' });
  assert.deepEqual(calls.pop(), ['create', { title: 'T', year: 1914, color_by: 'empire' }, { pool: 'web', address: '203.0.113.9' }]);
  ip = '160.79.106.35'; await call('create_history_map', { title: 'T', year: 1 }); assert.deepEqual(calls.pop()[2], { pool: 'claude' }); ip = '203.0.113.9';
  await refuse('create_history_map', { title: 'T', focus: 'Narnia' }, /Narnia/); await refuse('create_history_map', { title: 'T', year: 2100 }, /year/);
  await call('update_history_map', { map: `${HISTORY}/app#m=${old}`, year: 1920, remove: ['focus'] });
  calls.splice(0, calls.length - 1); assert.deepEqual(calls.pop().slice(0, 4), ['change', old, { year: 1920 }, ['focus']]);
  assert.equal((await call('find_historical_states', { query: 'Rome', year: 100 })).text, '{"query":"Rome","year":100}');
  assert.equal((await call('find_historical_states', { about: true })).text, '{"about":true}');
  assert.equal((await call('find_historical_events', { search: 'Rome', from_year: 400, to_year: 500 })).text, 'events {"search":"Rome","from_year":400,"to_year":500}');
  assert.equal((await call('read_map', { map: `${HISTORY}/app#m=${made}`, data: true })).text.split('\n\n')[1], `map ${made} {"data":true}`);
  await call('create_history_map', { title: 'T', project: '{"destination":"history"}', seconds_per_year: 0.02 }); assert.deepEqual(calls.pop()[1], { title: 'T', project: '{"destination":"history"}', seconds_per_year: 0.02 });
  console.log('PASS history maps are made, changed and looked up by Terra Historica');
}
{
  const link = (await call('create_map', { title: 'T', csv: 'c,v\nFrance,1\nSpain,2' })).structuredContent.url;
  await refuse('update_history_map', { map: link, year: 1 }, /update_map/); await refuse('update_map', { map: `${HISTORY}/app#m=${made}`, title: 'X' }, /update_history_map/);
  await refuse('update_map', { map: made, title: 'X' }, /update_history_map/); await refuse('update_map', { map: `${HISTORY}/app#m=${old}`, title: 'X' }, /not found/);
  // Maps of data that Terra Historica's own MCP server once made become Terra Cognita maps.
  const { url } = (await call('update_map', { map: `${HISTORY}/app#m=${present}`, colors: 'warm' })).structuredContent;
  assert(url.startsWith(`${ORIGIN}/app#m=`)); const map = await decodeState(JSON.parse(stored.get(url.split('#m=')[1]).value).state); assert.equal(map.meta.title, 'Kept'); assert.equal(map.choropleth.ramp, 'warm');
  console.log('PASS a link of the wrong app says which tool to use');
}
{
  const link = `${HISTORY}/app#m=${made}`;
  const { text } = await call('export_map', { map: link, format: 'gif', from_year: 1900, to_year: 1920, year_step: 5 });
  assert.match(text, /^https:\/\/maps\.example\/api\/exports\//); assert.deepEqual(rendered.pop(), { url: `${HISTORY}/app?export=1#m=${made}`, options: { format: 'gif', from_year: 1900, to_year: 1920, year_step: 5 } });
  assert.equal((await call('export_map', { map: link, format: 'csv' })).text.split('\n')[0], `${HISTORY}/api/maps/${made}.csv`);
  const data = (await call('create_map', { title: 'T', csv: 'c,v\nFrance,1\nSpain,2' })).structuredContent.url;
  await refuse('export_map', { map: data, format: 'gif', from_year: 1900 }, /history maps/);
  assert.equal((await call('export_map', { map: `${HISTORY}/app#m=${present}`, format: 'csv' })).text.split('\n')[0], `${HISTORY}/api/maps/${present}.csv`);
  await call('export_map', { map: data, format: 'png' }); assert(rendered.pop().url.startsWith(`${ORIGIN}/app?export=1#m=`));
  console.log('PASS files from maps of either app');
}
{
  const { HISTORICA, SHARE_LIMIT } = env;
  env.SHARE_LIMIT = { limit: async () => ({ success: false }) }; calls.length = 0; await refuse('create_history_map', { title: 'T', year: 1 }, /last minute/); assert.equal(calls.length, 0); env.SHARE_LIMIT = SHARE_LIMIT;
  delete env.HISTORICA; await refuse('create_history_map', { title: 'T', year: 1 }, /not available/); await refuse('update_map', { map: made, title: 'X' }, /not found/);
  env.HISTORICA = HISTORICA;
  console.log('PASS limits, and a copy without Terra Historica');
}
await client.close();

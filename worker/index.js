// The hosted Worker. Cloudflare serves the app's files itself; this code runs
// only for the paths in wrangler.jsonc's `run_worker_first`.
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.js';
import { callerKey, isClaude, within } from './caller.js';
import { exportFile } from './exports.js';
import { mapsApi, saveMap } from './maps.js';
import { measureLibrary } from './measures.js';

export { SaveBudget } from './budget.js';

// The build's data never changes while a Worker instance lives, so each file is
// read once per instance and the parsed regions keep their match index.
const cache = new Map();
function dataFile(env, name) {
  name = `mcp-data/${name}`;
  if (!cache.has(name)) cache.set(name, readFile(env, name).catch((error) => { cache.delete(name); throw error; }));
  return cache.get(name);
}
async function readFile(env, name) {
  const response = await env.ASSETS.fetch(new Request(`https://assets.local/${name}`));
  if (!response.ok || !/json/.test(response.headers.get('content-type') || '')) throw new Error(`Missing data file ${name}`);
  return response.json();
}

let library;
/** Every measure, searched and loaded. The list is kept for as long as the instance lives. */
function measures(env) {
  const readData = (name) => readFile(env, `data/measures/${name}`); // Not kept: together the UN files would fill the Worker's memory.
  library ||= measureLibrary({ readData, readBundled: (code) => dataFile(env, `${code}.json`) });
  return { ...library, readData };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const waitUntil = (promise) => ctx.waitUntil(promise);

    const loadRegions = (detail) => dataFile(env, `${detail}.json`);

    if (/^\/api\/(maps|exports)(\/|$)/.test(url.pathname)) return mapsApi(request, env, waitUntil, loadRegions);

    if (url.pathname === '/mcp') {
      // A person who opens the connector address in a browser gets the instructions.
      if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) return Response.redirect(`${url.origin}/support#ai`, 302);
      // Everyone using Claude arrives from the same few addresses, so those get
      // more room. Any other address is one caller, held to what a person can use.
      const claude = isClaude(request), address = callerKey(request);
      if (!await within(env.MCP_LIMIT, address, claude ? 1 : 5)) {
        return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many requests. Wait a minute, then try again.' } }, { status: 429, headers: { 'Retry-After': '60' } });
      }
      const caller = claude ? { pool: 'claude' } : { pool: 'web', address };
      const { fetch } = createMcpHandler(() => createServer({
        // Without its budget, saving would have no ceiling, so it is off.
        store: env.BUDGET && env.MAPS, origin: url.origin, waitUntil,
        loadRegions,
        loadFormer: () => dataFile(env, 'former-states.json'),
        loadGuides: () => dataFile(env, 'guides.json'),
        loadMeasures: () => dataFile(env, 'measures.json'),
        ...measures(env),
        allowSave: () => within(claude ? env.SAVE_LIMIT : env.SHARE_LIMIT, address),
        saveMap: (map) => saveMap(env, map, caller),
        exportFile: (map, options) => exportFile(env, { origin: url.origin, map, options, caller }),
        // Terra Historica counts what this caller saves against its own daily budget.
        historica: env.HISTORICA && {
          create: (spec) => env.HISTORICA.create(spec, caller), change: (id, changes, remove) => env.HISTORICA.change(id, changes, remove, caller),
          lookUp: (query) => env.HISTORICA.lookUp(query), events: (query) => env.HISTORICA.events(query),
          read: (id, options) => env.HISTORICA.read(id, options), open: (id) => env.HISTORICA.open(id)
        },
        historyOrigin: env.HISTORICA_ORIGIN
      }), { onerror: (error) => console.error(error) });
      return fetch(request);
    }

    return env.ASSETS.fetch(request);
  }
};

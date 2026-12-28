// The hosted Worker. Cloudflare serves the app's files itself; this code runs
// only for the paths in wrangler.jsonc's `run_worker_first`.
import { createMcpHandler } from '@modelcontextprotocol/server';
import { MapError } from './buildMap.js';
import { createServer } from './server.js';
import { mapsApi } from './maps.js';

// The build's data never changes while a Worker instance lives, so each file is
// read once per instance and the parsed regions keep their match index.
const cache = new Map();
function dataFile(env, name) {
  if (!cache.has(name)) {
    cache.set(name, env.ASSETS.fetch(new Request(`https://assets.local/mcp-data/${name}`)).then((response) => {
      if (!response.ok || !/json/.test(response.headers.get('content-type') || '')) throw new Error(`Missing data file ${name}`);
      return response.json();
    }).catch((error) => { cache.delete(name); throw error; }));
  }
  return cache.get(name);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const waitUntil = (promise) => ctx.waitUntil(promise);

    if (/^\/api\/maps(\/|$)/.test(url.pathname)) return mapsApi(request, env, waitUntil);

    if (url.pathname === '/mcp') {
      // A person who opens the connector address in a browser gets the instructions.
      if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) return Response.redirect(`${url.origin}/support#ai`, 302);
      const { fetch } = createMcpHandler(() => createServer({
        store: env.MAPS, origin: url.origin, waitUntil,
        loadRegions: (detail) => dataFile(env, `${detail}.json`),
        loadMeasures: () => dataFile(env, 'measures.json'),
        loadMeasure: async (code) => {
          const known = (await dataFile(env, 'measures.json')).map((measure) => measure.code);
          if (!known.includes(code)) { throw new MapError(`There is no measure "${code}". Available: ${known.join(', ')}.`); }
          return dataFile(env, `${code}.json`);
        },
        // Every person using Claude reaches this Worker from Anthropic's addresses,
        // so this limit is shared between them and has to be generous.
        allowSave: async () => !env.SAVE_LIMIT || (await env.SAVE_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success
      }), { onerror: (error) => console.error(error) });
      return fetch(request);
    }

    return env.ASSETS.fetch(request);
  }
};

import { DATA_FILES } from '../src/datasets.js';

// The pages an AI assistant shows beside the chat: an MCP App
// (https://github.com/modelcontextprotocol/ext-apps). It talks to the assistant,
// waits for the map the tool made, then loads the same viewer an exported map
// uses and hands it that map. The viewer and the geography come from the app's own
// site, so the page itself stays small. Terra Historica's maps have a page too.

export const MAP_VIEW = 'ui://terra-cognita/map.html';
export const HISTORY_VIEW = 'ui://terra-historica/map.html';
export const MAP_VIEW_TYPE = 'text/html;profile=mcp-app';

// What each app calls itself and what its exported maps read: `map` and `data` are
// the globals of src/exportedMap.js and src/geo.js, `files` is src/datasets.js.
const APPS = {
  [MAP_VIEW]: { name: 'Terra Cognita', map: '__TC_EXPORT__', data: '__IDG_DATA__', files: DATA_FILES },
  [HISTORY_VIEW]: {
    name: 'Terra Historica', map: '__TH_EXPORT__', data: '__TH_DATA__',
    // Every file a map there may show, from src/datasets.js in Terra Historica.
    files: {
      ...Object.fromEntries(['countries', 'provinces', 'rivers', 'lakes', 'country-profiles', 'world-bank-wdi'].map((name) => [name, DATA_FILES[name]])),
      'atlas-topology': 'data/atlas/world_topology.json', 'atlas-metadata': 'data/atlas/atlas_metadata.json'
    }
  }
};

/** Runs inside the page, so it can use nothing from this file but its arguments. */
function view(origin, app) {
  let next = 1, link = origin, opened = false;
  const waiting = new Map(), host = { theme: null };
  const post = (message) => parent.postMessage({ jsonrpc: '2.0', ...message }, '*');
  const request = (method, params) => new Promise((resolve, reject) => { waiting.set(next, { resolve, reject }); post({ id: next++, method, params }); });
  const say = (text) => { const status = document.getElementById('status'); if (status) status.textContent = text; };
  const resize = () => post({ method: 'ui/notifications/size-changed', params: { width: innerWidth, height: 560 } });
  host.open = (url) => request('ui/open-link', { url: url || link }).catch(() => {});

  const context = ({ theme } = {}) => {
    if (theme !== 'light' && theme !== 'dark') return;
    host.theme = theme;
    document.documentElement.dataset.theme = theme;
    dispatchEvent(new Event('tc-host-theme'));
  };

  const load = async (path, kind) => {
    const response = await fetch(`${origin}/${path}`);
    if (!response.ok) throw new Error(response.status === 404 ? 'the map has expired' : 'the map could not be loaded');
    return response[kind]();
  };

  async function open({ content = [], structuredContent, isError }) {
    const text = content.map((part) => part.text || '').join('\n');
    const id = structuredContent?.id || text.match(/#m=([a-z0-9]{20})/)?.[1];
    if (isError || !id) { say(isError ? 'The map was not made. The assistant can see why.' : 'There is no map to show.'); return; }
    if (opened) return;
    opened = true;
    link = `${origin}/app#m=${id}`;
    try {
      const [{ state }, shell] = await Promise.all([load(`api/maps/${id}`, 'json'), load('viewer-shell', 'text')]);
      window[app.map] = { state, views: {}, host };
      window[app.data] = {};
      for (const [name, path] of Object.entries(app.files)) {
        let data;
        Object.defineProperty(window[app.data], name, { get: () => (data ||= load(path, 'json')) });
      }
      // The viewer replaces this page. What was set on the window above stays;
      // every listener goes, so they are added again.
      document.open(); document.write(shell); document.close();
      listen();
      resize();
    } catch (error) {
      opened = false;
      say(`Could not show the map here: ${error.message}. `);
      const button = document.createElement('button');
      button.textContent = `Open in ${app.name}`; button.onclick = () => host.open();
      document.getElementById('status')?.append(button);
    }
  }

  function receive(event) {
    if (event.source !== parent || event.data?.jsonrpc !== '2.0') return;
    const { id, method, params, result, error } = event.data;
    if (!method) {
      const reply = waiting.get(id);
      waiting.delete(id);
      if (reply) error ? reply.reject(error) : reply.resolve(result);
    } else if (method === 'ui/notifications/tool-result') open(params || {});
    else if (method === 'ui/notifications/tool-cancelled') say('The map was cancelled.');
    else if (method === 'ui/notifications/host-context-changed') context(params);
    else if (id !== undefined) post(method === 'ping' || method === 'ui/resource-teardown' ? { id, result: {} } : { id, error: { code: -32601, message: 'Method not found' } });
  }

  // A frame like this one may not open tabs, so links go through the assistant.
  function follow(event) {
    const url = event.target.closest?.('a[href^="http"]')?.href;
    if (url) { event.preventDefault(); host.open(url); }
  }

  function listen() {
    addEventListener('message', receive);
    document.addEventListener('click', follow);
  }

  listen();
  request('ui/initialize', { protocolVersion: '2026-01-26', appInfo: { name: 'terra-suite', version: '2.0.0' }, appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] } })
    .then(({ hostContext } = {}) => { context(hostContext); post({ method: 'ui/notifications/initialized' }); resize(); })
    .catch(() => say('This assistant cannot show the map here. Use its link instead.'));
}

// Wrangler's bundler wraps named functions in a helper, `__name`, that the page
// would not have.
const page = (origin, app) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${app.name}</title>
<style>:root{color-scheme:light dark}html,body{height:100%;margin:0}body{display:grid;place-items:center;font:15px system-ui,sans-serif;background:light-dark(#f4f2ea,#111417);color:light-dark(#333,#ddd)}[data-theme=light]{color-scheme:light}[data-theme=dark]{color-scheme:dark}</style></head>
<body><p id="status" role="status">Drawing the map…</p><script>const __name = (fn) => fn; (${view})(${JSON.stringify(origin)}, ${JSON.stringify(app)});</script></body></html>`;

/** The page for one app's maps, whose site is `origin`, and how each assistant should show it. */
export const mapView = (uri, origin) => ({
  uri, mimeType: MAP_VIEW_TYPE, text: page(origin, APPS[uri]),
  _meta: {
    // Claude opens a view that prefers full screen in its side panel, without a click.
    ui: { csp: { connectDomains: [origin], resourceDomains: [origin] }, prefersBorder: false, preferredDisplayMode: 'fullscreen' },
    // ChatGPT reads its own key.
    'openai/ui': { availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'fullscreen' }
  }
});

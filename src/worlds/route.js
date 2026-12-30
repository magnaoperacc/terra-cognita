// Where the app is, read from the address: every world has its own, so reload,
// Back and a bookmark all work. Share links keep the `#m=` form they always had.

export function parseRoute(hash = '', search = '') {
  const params = new URLSearchParams(search);
  if (params.get('admin') === '1') return { screen: 'admin' };
  const [, kind, id] = hash.match(/^#([wdm])=([\w-]+)$/) || [];
  if (kind === 'm') return { screen: 'link', id };
  if (kind === 'd' || /^#d=/.test(hash)) return { screen: 'old-link' };
  if (/^#m=/.test(hash)) return { screen: 'link', id: hash.slice(3) };
  if (kind === 'w') return { screen: 'world', id };
  if (hash === '#earth') return { screen: 'earth' };
  if (hash === '#new' || params.has('import') || params.has('example')) return { screen: 'new' };
  return { screen: 'list' };
}

export const hashFor = ({ screen, id }) => ({ world: `#w=${id}`, earth: '#earth', new: '#new' })[screen] || '';

const listeners = new Set();
let handled = '';
const here = () => location.hash + location.search;
function changed() {
  if (here() === handled) return;
  handled = here();
  listeners.forEach((fn) => fn(currentRoute()));
}
export const currentRoute = () => parseRoute(location.hash, location.search);

export function onRoute(fn) {
  handled = here();
  if (!listeners.size) { window.addEventListener('hashchange', changed); window.addEventListener('popstate', changed); }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) { window.removeEventListener('hashchange', changed); window.removeEventListener('popstate', changed); }
  };
}

function write(route, method) {
  const hash = hashFor(route);
  // `import` and `example` say how a visit began, so they do not outlive it.
  const params = new URLSearchParams(location.search);
  if (route.screen !== 'new') { params.delete('import'); params.delete('example'); }
  const search = params.size ? `?${params}` : '';
  try { history[method](null, '', location.pathname + search + hash); } catch { location.hash = hash; }
}
/** Go somewhere, as a step that Back undoes. */
export function go(route) { write(route, 'pushState'); changed(); }
/** The same, for a caller that shows the place itself. */
export function goQuietly(route) { write(route, 'pushState'); handled = here(); }
/** Correct the address of what is already on screen. */
export function replaceRoute(route) { write(route, 'replaceState'); handled = here(); }

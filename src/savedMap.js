import { isStandalone } from './exportedMap.js';
import { decodeState } from './share.js';

/** Open a map saved by the MCP server (#m=...). The offline edition has no server to ask. */
export async function loadSavedMap(id) {
  if (isStandalone) throw new Error('it needs the online version of Terra Cognita');
  let response;
  try { response = await fetch(`/api/maps/${encodeURIComponent(id)}`); }
  catch { throw new Error('check your connection and try again'); }
  if (response.status === 404) throw new Error('the map has expired, or the link is incomplete');
  if (!response.ok) throw new Error('the map could not be loaded, try again in a moment');
  return decodeState((await response.json()).state);
}

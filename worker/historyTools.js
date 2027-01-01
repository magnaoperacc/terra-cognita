import { z } from 'zod';
import { MAX_CSV, MapError } from './buildMap.js';

// Terra Historica's part of the Terra Suite MCP server. Its own Worker builds and
// keeps its maps (worker/history.js there); the HISTORICA binding calls it.

export const HISTORICA = 'https://terrahistorica.magnaopera.cc';
/** The borders end up in one app or the other, so an assistant has to know which years each covers. */
export const ATLAS_YEARS = { from: 0, to: 2026 };

const COLOR_BY = ['form', 'empire_colonies', 'empire', 'core_colony', 'area', 'distinct', 'blank'];
const year = z.number().int().min(ATLAS_YEARS.from).max(ATLAS_YEARS.to);

/** `shared` is create_map's own fields: what is the same in both apps is described once. */
const historyFields = (shared) => ({
  title: shared.title, description: shared.description,
  year: year.optional().describe('Year to open on, from 0 AD to 2026. The viewer can play every other year from there. Default: with focus, the year that state was largest.'),
  color_by: z.enum(COLOR_BY).optional().describe('form of state, such as kingdom, republic or colony (default); empire_colonies, each empire with its colonies in a lighter shade; empire, only the major empires; core_colony, states against colonies; area, size of territory; distinct, a color for each state; blank, borders only.'),
  territories: z.enum(['lighter', 'merged', 'separate']).optional().describe('Colonies and other possessions: a lighter shade of their owner (default), merged into it, or separate states.'),
  show_only: z.string().max(200).optional().describe('One group of the legend to keep in full color, such as "British Empire" with color_by empire, or "Kingdom or principality" with form.'),
  highlight_changes: z.boolean().optional().describe('Highlight the borders that changed that year.'),
  show_names: z.boolean().optional().describe('Write the names of states on the map. Default true.'),
  color_seed: z.number().int().min(1).max(9999).optional().describe('Another number gives other colors, where color_by has a color for each state.'),
  seconds_per_year: z.number().min(0.02).max(60).optional().describe('Speed of the timeline. Default 0.22. 0.02 is the fastest, 50 years a second.'),
  hide_timeline: z.boolean().optional().describe('Show one year without the playback controls.'),
  focus: z.string().max(200).optional().describe('A state of the time to frame and highlight, such as "Ottoman Empire". It has to be on the map in year. "none" for no focus.'),
  focus_area: shared.focus_area,
  view: shared.view, projection: z.enum(['naturalEarth', 'robinson', 'winkel3', 'mercator', 'equirectangular', 'vanDerGrinten', 'equalEarth', 'mollweide']).optional().describe('Default naturalEarth.'),
  theme: shared.theme, map_colors: shared.map_colors, layers: shared.layers, rotation: shared.rotation,
  author: shared.author, date: shared.date, editable: shared.editable
});

/** Is this link one of Terra Historica's? */
export function isHistoryLink(map, origin = HISTORICA) {
  try { return [new URL(origin).host, new URL(HISTORICA).host].includes(new URL(String(map).trim()).host); } catch { return false; }
}

/** The binding with its `{ error }` answers turned back into errors. */
export function historyClient(binding) {
  const call = async (name, ...args) => {
    if (!binding) throw new MapError('The historical atlas is not available on this copy of Terra Suite.');
    const answer = await binding[name](...args);
    if (answer.error) throw new MapError(answer.error);
    return answer;
  };
  return Object.fromEntries(['create', 'change', 'lookUp', 'events', 'read', 'open'].map((name) => [name, (...args) => call(name, ...args)]));
}

export function registerHistoryTools(server, { guarded, history, origin, shared, shown, allowSave, idOf }) {
  const fields = historyFields(shared);
  const save = async (make) => {
    if (!await allowSave()) throw new MapError('Too many maps were made in the last minute. Wait a minute, then try again.');
    const { id, summary } = await make(), url = `${origin}/app#m=${id}`;
    return { data: { id, url, summary }, text: `${url}\n\n${summary}\n\nThe map is saved on Terra Historica's server. Anyone with the link can open it and make an editable copy. It is deleted after at least a year without being opened.` };
  };
  const annotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

  server.registerTool('find_historical_states', {
    title: 'Look up historical states',
    description: 'Look up states, empires and peoples in Terra Historica\'s atlas of 0 AD to 2026. By name: when each was on the map, what it was called and who ruled it. By year: every state of that year with its size, form and ruler, and the events of the year. Good for "who ruled this in 1500" and for finding the name to give create_history_map.',
    inputSchema: z.object({
      query: z.string().min(1).max(200).optional().describe('Name or part of one, in English.'),
      year: year.optional().describe('Without query, lists every state of this year. With it, says what the state was in this year, and lists the territories it owned.'),
      about: z.boolean().optional().describe('Include the atlas\'s sources and licenses, what was changed in them, and its limits.')
    }),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, guarded(async (query) => (await history.lookUp(query)).text));

  server.registerTool('find_historical_events', {
    title: 'Look up historical events',
    description: 'What Terra Historica\'s atlas notes about a span of years from 0 AD to 2026: landmark events, large states that appear or disappear, the periods, and the years when most borders changed. For one year, also whose borders changed. Good for choosing the year or the span of a history map.',
    inputSchema: z.object({
      search: z.string().min(1).max(200).optional().describe('Words an event must contain, such as "Constantinople".'),
      from_year: year.optional().describe('First year. Alone, only that year.'),
      to_year: year.optional().describe('Last year.')
    }),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, guarded(async (query) => (await history.events(query)).text));

  server.registerTool('create_history_map', {
    title: 'Create a history map',
    description: 'Make a Terra Historica map: the world\'s states and borders in any year from 0 AD to 2026, on a timeline the viewer can play. The borders are the atlas\'s own, so no data is needed or taken. Good for "show the Roman Empire at its height" or "the world in 1914". '
      + 'To color countries by the user\'s own numbers over changing borders, use create_map with historical_borders instead.',
    inputSchema: z.object({ ...fields, project: z.string().max(MAX_CSV).optional().describe('The text of a Terra Historica project file (.json) the user has, to open it as a map. Other settings sent with it replace its own.') }), annotations, _meta: shown
  }, guarded((spec) => save(() => history.create(spec))));

  server.registerTool('update_history_map', {
    title: 'Change a history map',
    description: 'Make a changed copy of a Terra Historica map and get a new link. Works on maps from create_history_map and on maps shared from the app. Send only what changes; the rest is kept. The old link keeps showing the old map.',
    inputSchema: z.object({
      map: z.string().max(500).describe('The link of the map to change.'), ...fields, title: fields.title.optional(),
      remove: z.array(z.enum(Object.keys(fields).filter((key) => !['title', 'year'].includes(key)))).optional().describe('Settings to put back to their defaults.')
    }),
    annotations, _meta: shown
  }, guarded(async ({ map, remove = [], ...changes }) => {
    const id = idOf(map);
    if (/^https?:/.test(map.trim()) && !isHistoryLink(map, origin)) throw new MapError('That is a Terra Cognita map. Change it with update_map.');
    if (!id) throw new MapError('That map was not found: the link is incomplete.');
    return save(() => history.change(id, changes, remove));
  }));
}

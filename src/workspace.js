import { bordersAvailable } from './borders/model.js';
import { normalizeDataset } from './datasets.js';

export const DESTINATIONS = ['explore', 'create'];
export const DESTINATION_PANELS = { explore: 'explore', create: 'data' };

/** Legacy documents have no destination. Their visible scene decides migration. */
export function destinationFor(state) {
  if (DESTINATIONS.includes(state.destination)) return state.destination;
  if (Object.values(state.sources?.series || {}).some(source => source?.kind === 'world-bank')) return 'explore';
  return hasUserContent(state) ? 'create' : 'explore';
}

export function hasUserContent(scene) {
  return Object.keys(scene?.data || {}).length > 0 || scene?.timeline?.years?.length > 0
    || Object.keys(scene?.timeline?.series || {}).length > 0 || scene?.points?.length > 0;
}

/** Historical borders are an option of the user's own country timelines, nowhere else. */
export const showsBorders = ({ destination, detail, timeline }) => destination === 'create' && !!timeline?.borders && bordersAvailable(timeline, detail);

// These are contexts inside the existing document, using the same renderers,
// importers and timeline. Camera, projection, theme and layers remain global.
export const SCENE_KEYS = ['data', 'timeline', 'choropleth', 'points', 'derived', 'sources', 'shareMeta', 'detail', 'frameIndex', 'selection', 'focus', 'atlas'];
export const sceneSlice = state => Object.fromEntries(SCENE_KEYS.map(key => [key, state[key]]));

const isHistoryDataset = id => typeof id === 'string' && id.startsWith('history-');

/** Did this project or link last show the removed History workspace? */
export const usedHistory = doc => doc.destination === 'history' || isHistoryDataset(doc.dataset_id || doc.detail);

/**
 * Projects and links saved before History was removed still open. The Create or
 * Explore scene saved beside it comes back on screen; any values that were
 * entered in History itself stay in the project rather than being discarded.
 */
export function withoutHistory(doc) {
  const { dataset_id, as_of, ...rest } = doc;
  const scenes = { ...(rest.workspaceScenes && typeof rest.workspaceScenes === 'object' ? rest.workspaceScenes : {}) };
  if (!hasUserContent(scenes.history)) delete scenes.history;
  let next = { ...rest, workspaceScenes: scenes };
  if (usedHistory(doc)) {
    // Its focus and frame belong to the removed workspace, not present-day geography.
    next = { ...next, focus: null, selection: null, frameIndex: 0 };
    if (doc.destination === 'history') {
      delete next.destination;
      const target = hasUserContent(scenes.create) ? 'create' : ['explore', 'create'].find(key => scenes[key]);
      if (target) {
        if (hasUserContent(next)) scenes.history = sceneSlice(next);
        // Every scene key is replaced, so nothing from History leaks into it.
        next = { ...next, ...sceneSlice(scenes[target]), destination: target };
        delete scenes[target];
      }
    }
  }
  return { ...next, detail: normalizeDataset(next.detail ?? dataset_id) };
}

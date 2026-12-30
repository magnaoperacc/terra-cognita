import { APP } from './app.js';
import { createWorld } from './library.js';
import { splitProject } from './migrate.js';

// Project files: what "Download" writes, and every file this app ever wrote.

const plainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/** A whole map, as against bare region values pasted into the Data panel. */
export const isWholeProject = (json) => plainObject(json) && !!(json.v || json.data || json.timeline || json.choropleth || json.alteraWorld);

export const fileSlug = (name) => String(name || '').normalize('NFC').replace(/[\\/:*?"<>|\s.]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || APP.slug;

/** The document with its name, which is all a project file is. */
export const projectText = (doc, name) => JSON.stringify({ v: 1, name, ...doc, world: undefined }, null, 2);

const NAMELESS = new RegExp(`^${APP.slug}( ?\\(\\d+\\))?$`, 'i');

/** The worlds in a project file or an editable link. Throws, having created nothing, when there are none. */
export function worldsIn(json, fallbackName = '') {
  if (!isWholeProject(json)) throw new Error(`it is not a ${APP.title} file`);
  if (json.v > 1) throw new Error(`it was made by a newer version of ${APP.title}`);
  const text = (value) => (typeof value === 'string' && value.trim() ? value : '');
  const name = text(json.name) || text(json.meta?.title) || (NAMELESS.test(fallbackName) ? '' : fallbackName);
  const worlds = splitProject(json, name);
  if (worlds.length) return worlds;
  if (json.v !== 1) throw new Error('there is no map in it');
  // A map with nothing on it yet is still a map.
  return [{ name: name || `Untitled ${APP.noun}`, doc: { v: 1, detail: json.detail, view: json.view, projection: json.projection } }];
}

export async function addWorlds(worlds) {
  const rows = [];
  // In reverse, so that the main one is the newest and comes first in the list.
  for (const { name, doc } of [...worlds].reverse()) rows.unshift(await createWorld({ name, doc }));
  return rows;
}

export async function openProjectText(text, fileName = '') {
  let json;
  try { json = JSON.parse(text); } catch { throw new Error('it is damaged, or is not a project file'); }
  return addWorlds(worldsIn(json, fileName.replace(/\.[^.]+$/, '')));
}

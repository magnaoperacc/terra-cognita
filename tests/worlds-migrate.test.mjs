import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { APP } from '../src/worlds/app.js';
import { migrateProjects, splitProject } from '../src/worlds/migrate.js';
import { DAY, listWorlds, readWorld } from '../src/worlds/library.js';

const field = (v) => ({ USA: { fields: [{ k: 'n', v }] } });
const world = { name: 'Rice & Salt', width: 2, height: 1, labelsRLE: [0, 1, 1, 1], polities: [{ id: 1, key: 'polity_1' }] };
const names = (list) => list.map((w) => w.name);

if (APP.pictures) {
  const [only, ...rest] = splitProject({ destination: 'create', data: field('1'), alteraWorld: world, showAlteraWorld: false, themePreference: 'dark' }, 'Untitled project');
  assert.equal(rest.length, 0); assert.equal(only.name, 'Rice & Salt');
  assert.equal(only.doc.showAlteraWorld, undefined, 'a world hidden by the old Clear button is shown again');
  assert.equal(only.doc.themePreference, undefined);
  assert.deepEqual(names(splitProject({ destination: 'explore', alteraWorld: world, workspaceScenes: {} }, 'Mine')), ['Mine']);
}
{
  const both = splitProject({ destination: 'explore', data: field('earth'), view: 'map', workspaceScenes: { create: { data: field('studio') } } }, 'GDP');
  assert.deepEqual(names(both), ['GDP', `GDP (${APP.earth})`]);
  assert.deepEqual(both.map((w) => w.doc.data.USA.fields[0].v), ['studio', 'earth']);
  assert(both.every((w) => w.doc.view === 'map' && w.doc.destination === 'create' && !w.doc.workspaceScenes));
  const history = splitProject({ destination: 'history', data: field('1914'), workspaceScenes: { create: { data: field('now') } } }, 'Old');
  assert.deepEqual(names(history), ['Old', 'Old (History)']);
  assert.equal(history[1].doc.data.USA.fields[0].v, '1914');
  assert.deepEqual(splitProject({ data: {}, timeline: null }, 'Empty'), []);
  console.log('PASS an old project becomes one world for each map in it');
}

const storageOf = (entries) => {
  const map = new Map(Object.entries(entries));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), key: (i) => [...map.keys()][i], get length() { return map.size; } };
};
{
  const storage = storageOf({
    'idg-projects': JSON.stringify([{ id: 'a', name: 'A', updatedAt: '2026-01-01T00:00:00Z' }, { id: 'bad', name: 'Broken' }, { id: 'c', name: 'C', updatedAt: '2026-02-01T00:00:00Z' }, { id: 'e', name: 'Empty' }]),
    'idg-active-project': 'c',
    'idg-project:a': JSON.stringify({ destination: 'create', data: field('a'), themePreference: 'light' }),
    'idg-project:bad': '{"data": {"USA',
    'idg-project:c': JSON.stringify({ destination: 'create', data: field('c'), themePreference: 'dark' }),
    'idg-project:e': JSON.stringify({ data: {} }),
    'idg-state': JSON.stringify({ data: field('old'), destination: 'create' })
  });
  // Cut off after the first project: the note that everything moved is never written.
  let reads = 0;
  const cutOff = { ...storage, get length() { return storage.length; }, getItem: (k) => { if (k === 'idg-project:c' && ++reads > 1) throw new Error('closed'); return storage.getItem(k); } };
  await migrateProjects(cutOff).catch(() => {});
  storage.removeItem('idg-moved');
  const now = Date.now();
  const { unreadable, failed } = await migrateProjects(storage, now);
  assert.equal(failed, false);
  assert.deepEqual(unreadable, [{ key: 'idg-project:bad', name: 'Broken' }]);
  const list = await listWorlds();
  assert.deepEqual(names(list).sort(), ['A', 'C', `Untitled ${APP.noun}`].sort(), 'nothing twice, nothing missing');
  assert.equal(list.find((r) => r.name === 'A').updatedAt, Date.parse('2026-01-01T00:00:00Z'));
  assert.equal((await readWorld(list.find((r) => r.name === 'C').id)).doc.data.USA.fields[0].v, 'c');
  assert.equal(storage.getItem('idg-theme'), 'dark', 'the theme comes from the project open last');
  await migrateProjects(storage, now + 29 * DAY);
  assert(storage.getItem('idg-project:a'));
  assert.equal((await migrateProjects(storage, now + 30 * DAY)).unreadable.length, 1);
  assert.equal(storage.getItem('idg-project:a'), null); assert.equal(storage.getItem('idg-state'), null);
  assert(storage.getItem('idg-project:bad'), 'what could not be read is never removed');
  assert.equal((await listWorlds()).length, 3);
  console.log('PASS projects move once, survive an interruption, and old copies stay 30 days');
}
{
  // Credits that came with a file or link stay; the title is the world's own name.
  const [world] = splitProject({ destination: 'create', data: field('a'), meta: { title: 'Old title', author: 'Ada' } }, 'Mine');
  assert.equal(world.name, 'Mine'); assert.equal(world.doc.shareMeta.author, 'Ada'); assert(!world.doc.shareMeta.title);
  console.log('PASS credits move with a project');
}

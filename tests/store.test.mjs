import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
const storage = new Map([['idg-theme', 'dark']]);
globalThis.localStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k), key: (i) => [...storage.keys()][i], get length() { return storage.size; } };
const events = {};
globalThis.document = { visibilityState: 'visible', addEventListener: (key, fn) => { events[key] = fn; } };
globalThis.window = { addEventListener: (key, fn) => { events[key] = fn; } };
const store = await import('../src/store.js');
const lib = await import('../src/worlds/library.js');
const session = await import('../src/worlds/session.js');
const { APP } = await import('../src/worlds/app.js');
const { getState, set, commit, undo, redo } = store;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const field = (v) => ({ USA: { fields: [{ k: 'n', v: String(v) }] } });
const start = async (name, doc = {}) => { const row = await lib.createWorld({ name, doc: { v: 1, ...doc } }); await session.openWorld(row.id); return row.id; };
const saved = async (id) => (await lib.readWorld(id));
const value = (doc) => doc.data.USA?.fields[0].v;

{
  const id = await start('Old', { autoRotate: true, rotateSpeed: 'slow', themePreference: 'light', timeline: { label: 'GDP', years: ['2020'], values: { USA: { 2020: '1' } } } });
  assert.equal(getState().rotationsPerMinute, 0.25);
  assert.deepEqual(getState().timeline.series.GDP.values, { USA: { 2020: '1' } });
  assert.equal(getState().themePreference, 'dark', 'the theme belongs to the app, not to a map');
  assert.deepEqual(getState().world, { id, name: 'Old' });
  for (let i = 0; i < 100; i++) set({ frameIndex: i, playing: true, selection: 'USA' });
  set({ themePreference: 'system' });
  await wait(450);
  assert.equal((await saved(id)).row.revision, 1, 'opening, looking and playing are not edits');
  assert.equal(storage.get('idg-theme'), 'system');
  for (let i = 1; i <= 110; i++) commit({ data: field(i) });
  await wait(500);
  assert.equal((await saved(id)).row.revision, 2, 'a burst of edits is one save');
  assert.equal(getState().saveStatus, 'saved');
  for (let i = 0; i < 100; i++) undo();
  assert.equal(store.canUndo(), false); assert.equal(value(getState()), '10');
  for (let i = 0; i < 100; i++) redo();
  assert.equal(value(getState()), '110');
  commit({ sources: { data: { name: 'test.csv' }, series: {} }, focus: { key: 'USA' } });
  commit({ sources: { data: null, series: {} }, focus: null }); undo();
  assert.equal(getState().sources.data.name, 'test.csv'); assert.equal(getState().focus.key, 'USA');
  store.loadDocument({ data: {} }, { view: 'map', detail: 'provinces' }); undo();
  assert.equal(getState().view, 'globe'); redo(); assert.equal(getState().view, 'map');
  await session.saveNow();
  const { doc } = await saved(id);
  assert.equal(doc.timeline.years, undefined, 'the shown series is not stored twice');
  assert.deepEqual(store.normalizeTimeline(doc.timeline), getState().timeline);
  for (const key of ['playing', 'theme', 'themePreference', 'saveStatus', 'world']) assert.equal(doc[key], undefined, `${key} is not part of a map`);
  await session.renameOpenWorld('New name'); assert.equal(getState().world.name, 'New name');
  console.log('PASS 100-step history, saving, and what does not count as an edit');
}
{
  // Clearing is one undo step and leaves the borders.
  commit({ data: field(4), points: [{ id: 'p', lat: 0, lng: 0 }], derived: [{ id: 'calc' }], sources: { data: { name: 'sample' }, series: {} } });
  const before = structuredClone(getState());
  store.clearCurrentData();
  assert.deepEqual([getState().data, getState().timeline.series, getState().points, getState().derived], [{}, {}, [], []]);
  assert.equal(getState().detail, before.detail);
  undo();
  for (const key of ['data', 'timeline', 'choropleth', 'points', 'derived', 'sources']) assert.deepEqual(getState()[key], before[key]);
  if (APP.pictures) {
    commit({ alteraWorld: { name: 'W' } }); commit({ alteraWorld: null, showAlteraWorld: false }); undo();
    assert.equal(getState().showAlteraWorld, true, 'a world brought back by undo is visible');
    undo();
  }
  await session.saveNow();
  console.log('PASS clearing is undone whole');
}
{
  // The same world open somewhere else.
  const id = await start('Shared', { data: field(1) });
  commit({ data: field('mine') });
  await lib.saveWorld(id, JSON.stringify({ v: 1, data: field('theirs') }), { revision: 1 });
  assert.equal(await session.saveNow(), false);
  assert.equal(getState().saveStatus, 'changed');
  assert.equal(value((await saved(id)).doc), 'theirs'); assert.equal(value(getState()), 'mine');
  const copy = await session.keepAsWorld(session.conflictName());
  assert.equal(copy.name, 'Shared (my copy)'); assert.equal(value((await saved(copy.id)).doc), 'mine');
  await session.openWorld(id); assert.equal(value(getState()), 'theirs');
  await lib.deleteWorld(id); commit({ data: field('late') });
  assert.equal(await session.saveNow(), false); assert.equal(getState().saveStatus, 'deleted');
  assert.equal(await saved(id), null, 'a deleted world does not come back');
  session.abandonWorld();
  console.log('PASS two copies of one world never lose either version');
}
{
  // The page closes before the delay is over, and the database never answers.
  const id = await start('Closing', { data: field(1) });
  commit({ data: field('last edit') });
  events.pagehide();
  const note = storage.get(`idg-unsaved:${id}`);
  assert(note, 'the edit is set down at once');
  await session.saveNow();
  assert.equal(storage.has(`idg-unsaved:${id}`), false);
  assert.equal(value((await saved(id)).doc), 'last edit');
  storage.set(`idg-unsaved:${id}`, note); await session.rescueUnsaved();
  assert.equal((await saved(id)).row.revision, 2, 'a save that did land is not repeated');
  storage.set(`idg-unsaved:${id}`, JSON.stringify({ revision: 2, saveId: 'n', json: JSON.stringify({ v: 1, data: field('rescued') }) }));
  await session.rescueUnsaved();
  assert.equal(value((await saved(id)).doc), 'rescued');
  storage.set(`idg-unsaved:${id}`, JSON.stringify({ revision: 1, saveId: 'o', json: JSON.stringify({ v: 1, data: field('older') }) }));
  await session.rescueUnsaved();
  assert.equal(value((await saved(id)).doc), 'rescued', 'a rescued edit never replaces a newer save');
  assert((await lib.listWorlds()).some((row) => row.name === 'Closing (unsaved changes)'), 'it is kept beside it');
  assert.equal([...storage.keys()].some((key) => key.startsWith('idg-unsaved:')), false);
  session.abandonWorld();
  console.log('PASS the last edit survives a closing page');
}
{
  // Looking at someone's map touches nothing, and a copy is a world of its own.
  const id = await start('Mine', { data: field('mine') });
  await session.closeWorld();
  const count = (await lib.listWorlds()).length;
  const shared = (year) => [{ data: {}, points: [], derived: [], sources: { data: null, series: {} }, destination: 'explore',
    timeline: { label: 'L', years: [year], values: {}, series: { L: { years: [year], values: {} } } } }, { view: 'map', shareMeta: { title: 'T', source: 'S' } }];
  store.viewDocument(...shared('1960')); store.viewDocument(...shared('2024'));
  assert.deepEqual(getState().timeline.years, ['2024'], 'a second link replaces the first');
  assert.equal(getState().viewOnly, true); assert.equal(store.canUndo(), false);
  set({ view: 'globe' }); await wait(450);
  assert.equal((await lib.listWorlds()).length, count);
  const row = await session.keepAsWorld('Shared map');
  await session.openWorld(row.id);
  assert.equal(getState().viewOnly, false); assert.equal(getState().destination, 'create');
  assert.deepEqual(getState().timeline.years, ['2024']); assert.deepEqual(getState().shareMeta, { source: 'S' });
  assert.equal(value((await saved(id)).doc), 'mine');
  session.abandonWorld();
  await session.openEarth(); assert.equal(getState().destination, 'explore'); assert.equal(getState().world, null);
  set({ view: 'map' }); await session.closeWorld(); await session.openEarth();
  assert.equal(getState().view, 'map', 'Earth keeps its last view'); assert.equal((await lib.listWorlds()).length, count + 1);
  await session.closeWorld();
  console.log('PASS shared maps and Earth are not worlds until they are kept');
}
{
  // Storage that refuses a write: the map stays, says so, and tries again.
  const id = await start('Full', { data: field(1) });
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
  commit({ data: field(2) });
  assert.equal(await session.saveNow(), false); assert.equal(getState().saveStatus, 'error');
  assert.equal(value(getState()), '2');
  IDBObjectStore.prototype.put = put;
  commit({ data: field(3) }); assert.equal(await session.saveNow(), true);
  assert.equal(getState().saveStatus, 'saved'); assert.equal(value((await saved(id)).doc), '3');
  session.abandonWorld();
  console.log('PASS a failed save is reported and retried');
}
{
  // Letting go of a drawn area used to count as a click on empty map, which closed the selection and the area with it.
  const region = { kind: 'region', key: 'FRA', detail: 'countries', name: 'France' }, box = { kind: 'box', west: -10, south: 35, east: 30, north: 60, name: 'Europe' };
  const after = (destination, focus) => { set({ destination, focus, selection: 'FRA' }); store.clearSelection(); assert.equal(getState().selection, null); return getState().focus; };
  assert.equal(after('explore', region), null, 'on Earth a region\'s focus leaves with its selection');
  assert.equal(after('explore', box), box, 'a drawn area stays');
  assert.equal(after('create', region), region, 'as does any focus in a world');
  console.log('PASS closing a selection keeps a drawn area of focus');
}

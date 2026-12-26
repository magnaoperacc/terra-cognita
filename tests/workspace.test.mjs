import assert from 'node:assert/strict';
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
const { getState, set, commit, switchDestination, undo, redo, saveProject, createProject, openProject, getProjectId } = await import('../src/store.js');
switchDestination('create');
commit({ data: { USA: { fields: [{ k: 'user value', v: '42' }] } } });
set({ view: 'map', projection: 'mercator', frameIndex: 4, focus: { key: 'USA', detail: 'countries' }, selection: 'USA' });
switchDestination('explore');
assert.deepEqual(getState().data, {});
assert.equal(getState().view, 'map'); assert.equal(getState().selection, 'USA');
commit({ timeline: { label: 'GDP', years: ['2020', '2021'], values: { USA: { 2020: 1, 2021: 2 } }, series: {} }, atlas: { a: 'NY.GDP.MKTP.CD' } });
set({ frameIndex: 1 });
switchDestination('history'); assert.equal(getState().destination, 'explore', 'the removed History destination is ignored');
assert.equal(getState().frameIndex, 1); assert.equal(getState().atlas.a, 'NY.GDP.MKTP.CD');
switchDestination('create'); assert.equal(getState().data.USA.fields[0].v, '42');
undo(); assert.deepEqual(getState().data, {}); redo(); assert.equal(getState().data.USA.fields[0].v, '42');
assert.equal(getState().projection, 'mercator');
saveProject('Workspace preservation test'); const id = getProjectId();
assert(createProject('Other')); assert(openProject(id));
switchDestination('explore'); assert.equal(getState().frameIndex, 1); assert.equal(getState().timeline.label, 'GDP');
set({ viewOnly: true }); switchDestination('create'); assert.equal(getState().destination, 'explore');
set({ viewOnly: false });

// Projects saved while History was on screen reopen without losing anything.
const { withoutHistory } = await import('../src/workspace.js');
const { writeProject } = await import('../src/projects.js');
const created = { data: { FRA: { fields: [{ k: 'mine', v: '7' }] } }, detail: 'provinces' };
const explored = { data: {}, detail: 'countries', atlas: { a: 'NY.GDP.MKTP.CD' } };
const shown = { destination: 'history', detail: 'history-old', as_of: '1914', frameIndex: 9, focus: { key: 'x' }, data: {}, view: 'map' };
writeProject('old-history', 'Old', { ...shown, workspaceScenes: { create: created, explore: explored } });
assert(openProject('old-history'));
assert.equal(getState().destination, 'create'); assert.equal(getState().detail, 'provinces');
assert.equal(getState().data.FRA.fields[0].v, '7'); assert.equal(getState().focus, null); assert.equal(getState().frameIndex, 0);
assert.equal(getState().view, 'map'); assert(!('as_of' in getState()));
switchDestination('explore'); assert.equal(getState().atlas.a, 'NY.GDP.MKTP.CD');
switchDestination('create'); assert.equal(getState().data.FRA.fields[0].v, '7');
writeProject('bare-history', 'Bare', shown); assert(openProject('bare-history'));
assert.equal(getState().destination, 'explore'); assert.equal(getState().detail, 'countries');

// Values entered in History are kept beside the restored scene, never dropped.
const own = { DEU: { color: '#123456' } };
const both = withoutHistory({ ...shown, data: own, workspaceScenes: { create: created } });
assert.deepEqual(both.data, created.data); assert.deepEqual(both.workspaceScenes.history.data, own);
assert.deepEqual(withoutHistory({ detail: 'history-world', data: own }).data, own);
assert.equal(withoutHistory({ destination: 'explore', detail: 'countries', focus: { key: 'USA' }, frameIndex: 3, workspaceScenes: { history: shown } }).frameIndex, 3);
assert.deepEqual(withoutHistory({ workspaceScenes: { history: shown } }).workspaceScenes, {});
console.log('PASS destination context, compatible focus/selection, shared view, per-context undo/redo, project persistence and view-only guard');

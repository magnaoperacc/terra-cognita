import assert from 'node:assert/strict';
import { withoutHistory } from '../src/workspace.js';

// Projects saved while the removed History workspace was on screen lose nothing.
const created = { data: { FRA: { fields: [{ k: 'mine', v: '7' }] } }, detail: 'provinces' };
const explored = { data: {}, detail: 'countries', atlas: { a: 'NY.GDP.MKTP.CD' } };
const shown = { destination: 'history', detail: 'history-old', as_of: '1914', frameIndex: 9, focus: { key: 'x' }, data: {}, view: 'map' };
const reopened = withoutHistory({ ...shown, workspaceScenes: { create: created, explore: explored } });
assert.equal(reopened.destination, 'create'); assert.equal(reopened.detail, 'provinces'); assert.equal(reopened.view, 'map');
assert.deepEqual(reopened.data, created.data); assert(!reopened.focus); assert(!('as_of' in reopened));
assert.deepEqual(reopened.workspaceScenes, { explore: explored });
assert.equal(withoutHistory(shown).detail, 'countries');

// Values entered in History are kept beside the restored scene, never dropped.
const own = { DEU: { color: '#123456' } };
const both = withoutHistory({ ...shown, data: own, workspaceScenes: { create: created } });
assert.deepEqual(both.data, created.data); assert.deepEqual(both.workspaceScenes.history.data, own);
assert.deepEqual(withoutHistory({ detail: 'history-world', data: own }).data, own);
assert.equal(withoutHistory({ destination: 'explore', detail: 'countries', focus: { key: 'USA' }, frameIndex: 3, workspaceScenes: { history: shown } }).frameIndex, 3);
assert.deepEqual(withoutHistory({ workspaceScenes: { history: shown } }).workspaceScenes, {});
console.log('PASS projects from the removed History workspace keep every value');

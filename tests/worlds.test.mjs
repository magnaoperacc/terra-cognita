import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
const lib = await import('../src/worlds/library.js');
const { DAY } = lib;
const doc = (value) => ({ v: 1, data: { USA: { fields: [{ k: 'n', v: String(value) }] } } });
const valueOf = (world) => world.doc.data.USA.fields[0].v;

{
  const row = await lib.createWorld({ name: '  Rice &  Salt ', doc: doc(1), now: 100 });
  assert.equal(row.name, 'Rice & Salt');
  assert.match(row.id, /^[\w-]{22}$/, 'an id holds at least 100 random bits');
  assert.equal(valueOf(await lib.readWorld(row.id)), '1');
  assert.equal(await lib.readWorld('nothing'), null);
  await lib.renameWorld(row.id, '   ');
  assert.equal((await lib.readWorld(row.id)).row.name, 'Rice & Salt', 'an empty name keeps the old one');
  await lib.renameWorld(row.id, 'Renamed');
  const later = await lib.createWorld({ name: '', doc: doc(2), now: 200 });
  assert.match(later.name, /^Untitled /);
  assert.deepEqual((await lib.listWorlds()).map((r) => r.id), [later.id, row.id], 'newest edit first');
  const saved = await lib.saveWorld(row.id, JSON.stringify(doc(3)), { revision: 1, now: 300 });
  assert(saved.ok); assert.equal(saved.row.name, 'Renamed');
  assert.equal((await lib.listWorlds())[0].id, row.id);
  console.log('PASS worlds are created, renamed, listed and saved');

  // Two tabs on one world: the second save says so and loses nothing.
  const late = await lib.saveWorld(row.id, JSON.stringify(doc(99)), { revision: 1 });
  assert.deepEqual(late, { ok: false, reason: 'changed' });
  assert.equal(valueOf(await lib.readWorld(row.id)), '3');
  const once = await lib.saveWorld(row.id, JSON.stringify(doc(4)), { revision: 2, saveId: 'x' });
  const twice = await lib.saveWorld(row.id, JSON.stringify(doc(4)), { revision: 2, saveId: 'x' });
  assert.equal(once.row.revision, 3); assert.equal(twice.row.revision, 3, 'repeating a save that landed is not a conflict');
  console.log('PASS an older copy never overwrites a newer save');

  await lib.setPreview(row.id, 3, 'data:,');
  const copy = await lib.duplicateWorld(row.id);
  assert.equal(copy.name, 'Renamed copy'); assert.equal(copy.previewRevision, 1);
  assert.equal(valueOf(await lib.readWorld(copy.id)), '4');
  assert.equal((await lib.readWorld(row.id)).row.revision, 3);
  const count = (await lib.listWorlds()).length;
  await assert.rejects(lib.duplicateWorld('gone'));
  assert.equal((await lib.listWorlds()).length, count, 'a failed copy leaves nothing behind');
  console.log('PASS duplicating leaves the original alone');

  await lib.deleteWorld(copy.id, 1000);
  assert.equal(await lib.readWorld(copy.id), null);
  assert.deepEqual(await lib.saveWorld(copy.id, JSON.stringify(doc(5)), { revision: 1 }), { ok: false, reason: 'deleted' });
  assert.equal((await lib.listDeleted()).length, 1, 'a tab still open does not bring it back');
  await lib.restoreWorld(copy.id);
  assert.equal(valueOf(await lib.readWorld(copy.id)), '4');
  await lib.deleteWorld(copy.id, 1000);
  await lib.purgeDeleted(1000 + 29 * DAY); assert.equal((await lib.listDeleted()).length, 1);
  await lib.purgeDeleted(1000 + 30 * DAY); assert.equal((await lib.listDeleted()).length, 0);
  assert.equal(await lib.readText(copy.id), null);
  console.log('PASS deleted worlds can be restored for 30 days');
}
{
  const draft = { step: 'align', labels: new Int16Array([1, 2, 3]) };
  const row = await lib.createDraftWorld({ name: 'Import', draft });
  assert.equal(row.kind, 'draft');
  assert.equal((await lib.readWorld(row.id)).doc, null);
  assert.deepEqual(await lib.readDraft(row.id), draft, 'grids survive as they are');
  assert(await lib.writeDraft(row.id, { step: 'edit' }, { importing: true }));
  const done = await lib.saveWorld(row.id, JSON.stringify({ ...doc(1), alteraWorld: { width: 1, height: 1, labelsRLE: [0, 1], polities: [{ id: 1 }, { id: 2 }] } }),
    { revision: 1, endDraft: true, name: 'Done' });
  assert.deepEqual([done.row.kind, done.row.polities, done.row.name, done.row.hasDraft], ['imported', 2, 'Done', false]);
  assert.equal(await lib.readDraft(row.id), null);
  assert.equal(await lib.writeDraft(row.id, draft, { importing: true }), false, 'a finished import is not turned back into a draft');
  await lib.writeDraft(row.id, draft);
  const after = (await lib.readWorld(row.id)).row;
  assert(after.hasDraft); assert.equal(after.revision, done.row.revision, 'a draft is not a save');
  await lib.removeDraft(row.id);
  assert.equal((await lib.readWorld(row.id)).row.hasDraft, false);
  console.log('PASS drafts sit beside a world until they are used');
}
{
  const { parseRoute } = await import('../src/worlds/route.js');
  const { fileSlug, isWholeProject, openProjectText, projectText } = await import('../src/worlds/files.js');
  assert.deepEqual(parseRoute('', ''), { screen: 'list' });
  assert.deepEqual(parseRoute('#w=ab_-9'), { screen: 'world', id: 'ab_-9' });
  assert.deepEqual(parseRoute('#m=abc'), { screen: 'link', id: 'abc' });
  assert.equal(parseRoute('#d=xx.yy').screen, 'old-link');
  assert.equal(parseRoute('#earth').screen, 'earth'); assert.equal(parseRoute('', '?import=1').screen, 'new');
  assert.equal(parseRoute('#w=x', '?admin=1').screen, 'admin'); assert.equal(parseRoute('#w=<b>').screen, 'list');
  assert.equal(isWholeProject({ USA: { fields: [] } }), false); assert(isWholeProject({ data: {} }));
  assert.equal(fileSlug('Rice & Salt: 1405/1500'), 'Rice-&-Salt-1405-1500'); assert(fileSlug('..'));

  const before = (await lib.listWorlds()).length;
  for (const bad of ['{"data": {', '[]', '{"name":"x","version":"1.0.0"}', '{"v":7,"data":{}}', '{"data":[1]}', '{"data":{}}']) {
    await assert.rejects(openProjectText(bad, 'bad.json'), undefined, bad);
  }
  assert.equal((await lib.listWorlds()).length, before, 'a file that does not open leaves no card');
  const [row] = await openProjectText(projectText(doc(8), 'Named'), 'file.json');
  assert.equal(row.name, 'Named'); assert.equal(valueOf(await lib.readWorld(row.id)), '8');
  assert.equal((await openProjectText(JSON.stringify(doc(9)), 'My map.json'))[0].name, 'My map');
  assert.equal((await openProjectText(JSON.stringify({ ...doc(9), meta: { title: 'From a link' } })))[0].name, 'From a link');
  assert.equal((await openProjectText('{"v":1,"data":{}}', 'Blank.json'))[0].name, 'Blank');
  console.log('PASS addresses and project files');
}

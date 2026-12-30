// Worlds in a real browser, on the production build: `npm run test:browser`.
// Needs Playwright and Chromium, which CI does not have, so it is run by hand.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { APP } from '../src/worlds/app.js';
import { encodeState } from '../src/share.js';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright'); }
// Name part of a check to run just that one, or `1/2` and `2/2` to run it in halves.
const [, part, parts] = /^(\d)\/(\d)$/.exec(process.argv[2] || '') || [];
const only = parts ? '' : process.argv[2];
const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
const base = `http://127.0.0.1:${server.httpServer.address().port}/app`;
const browser = await playwright.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const field = (v, k = 'n') => ({ USA: { fields: [{ k, v: String(v) }] } });
const grid = (name, color) => ({ version: 1, name, width: 360, height: 180, nextId: 3, alignment: null, extractionOptions: null, labelsRLE: [1, 30000, 2, 34800],
  polities: [{ id: 1, key: 'polity_1', code: 'A', name: 'Norland', color, areaKm2: 5 }, { id: 2, key: 'polity_2', code: 'B', name: 'Sudland', color: '#457b9d', areaKm2: 7 }] });
const links = {};
const failures = [];

async function visitor({ old = {}, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...options });
  await context.addInitScript((entries) => { if (window.origin === 'null' && location.protocol !== 'file:') return; if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v); } }, old);
  await context.route('**/api/maps/*', (route) => { const map = links[route.request().url().split('/').pop()]; return map ? route.fulfill({ body: JSON.stringify({ state: map }), contentType: 'application/json' }) : route.fulfill({ status: 404, body: '{}' }); });
  await context.route('**/api/config', (route) => route.fulfill({ status: 404, body: '' }));
  const open = async (path = '') => {
    const page = await context.newPage();
    page.on('pageerror', (error) => failures.push(`page error: ${error.message}`));
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto(base + path);
    return page;
  };
  return { context, open };
}
const cards = (page) => page.locator('.world-card-name').allTextContents();
const card = (page, name) => page.locator('.world-card', { hasText: name });
const saved = (page) => page.locator('.world-status.saved').waitFor();
const toList = async (page) => { await page.locator('.world-back').click(); await page.locator('.world-card').first().waitFor(); };
const drop = (page, name, body, type) => page.evaluate(([fileName, text, mime]) => {
  const data = new DataTransfer(); data.items.add(new File([text], fileName, { type: mime }));
  document.querySelector('.stage').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
}, [name, body, type]);
const project = (name, extra = {}) => JSON.stringify({ v: 1, name, destination: 'create', view: 'map', data: field(name), ...extra });
const seeded = { 'idg-projects': JSON.stringify([{ id: 'p1', name: 'First', updatedAt: '2026-05-01T00:00:00Z' }, { id: 'p2', name: 'Second', updatedAt: '2026-06-01T00:00:00Z' }]), 'idg-active-project': 'p2',
  'idg-project:p1': project('First', { themePreference: 'dark' }), 'idg-project:p2': project('Second', { themePreference: 'light', workspaceScenes: { explore: { data: field('e') } } }) };

const checks = {
  async 'old projects move once, with one theme'() {
    const { open } = await visitor({ old: { ...seeded, 'idg-project:bad': '{oops' } });
    const page = await open();
    await page.locator('.world-card').first().waitFor();
    assert.deepEqual(await cards(page), ['Second', `Second (${APP.earth})`, 'First']);
    assert(await page.getByText('One older project is damaged').isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    await page.locator('.world-card img').nth(2).waitFor({ timeout: 30000 });
    await page.reload(); await page.locator('.world-card').first().waitFor();
    assert.equal((await cards(page)).length, 3);
    await card(page, 'First').locator('.world-card-open').click(); await saved(page);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light', 'opening another does not change light or dark');
  },
  async 'a project file never replaces the open one'() {
    const { open } = await visitor({ old: seeded });
    const page = await open();
    await card(page, 'First').locator('.world-card-open').click(); await saved(page);
    const url = page.url();
    await drop(page, 'other.json', project('Other'), 'application/json');
    await page.locator('.world-name', { hasText: 'Other' }).waitFor();
    assert.notEqual(page.url(), url);
    await drop(page, 'broken.json', '{"data": {', 'application/json');
    await page.getByText('Could not open that file').first().waitFor();
    await page.goBack(); await page.locator('.world-name', { hasText: 'First' }).waitFor();
    await toList(page);
    assert.equal((await cards(page)).length, 4);
  },
  async 'an editable link makes one world, and a reload does not make another'() {
    const state = { data: field('shared'), destination: 'create', view: 'map', detail: 'countries', timeline: undefined, sources: {}, choropleth: {}, layers: {}, mapColors: {} };
    links.edit = await encodeState(state, { meta: { title: 'From a friend' } });
    links.view = await encodeState({ ...state, theme: 'dark', themePreference: 'dark' }, { viewOnly: true, meta: { title: 'Look only' } });
    const { open } = await visitor({ old: seeded });
    const page = await open('#earth');
    await page.locator('.world-name', { hasText: APP.earth }).waitFor();
    await page.evaluate(() => { location.hash = '#m=edit'; });
    await page.locator('.world-name', { hasText: 'From a friend' }).waitFor();
    assert.match(page.url(), /#w=/);
    await page.reload(); await page.locator('.world-name', { hasText: 'From a friend' }).waitFor();
    await toList(page); assert.equal((await cards(page)).filter((name) => name === 'From a friend').length, 1);
    await page.evaluate(() => { location.hash = '#m=view'; });
    await page.getByText('Look only').waitFor();
    await page.goBack(); await page.locator('.worlds-head').waitFor();
    assert.equal((await cards(page)).length, 4, 'looking leaves nothing behind');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light', 'and does not change light or dark');
    await page.evaluate(() => { location.hash = '#m=view'; });
    await page.getByText('Make an editable copy').click();
    await page.locator('button.world-name', { hasText: 'Look only' }).waitFor();
    await page.evaluate(() => { location.hash = '#m=missing'; });
    await page.getByRole('alert').filter({ hasText: 'Could not open that' }).waitFor();
  },
  async 'two tabs and a deleted world'() {
    const { open } = await visitor({ old: seeded });
    const one = await open();
    await card(one, 'First').locator('.world-card-open').click(); await saved(one);
    const two = await open(new URL(one.url()).hash); await saved(two);
    await one.waitForTimeout(700);
    assert.equal(await one.locator('.save-warning').count(), 0, 'opening it twice is not a conflict');
    await two.getByRole('button', { name: '3D globe' }).click(); await one.getByText('changed somewhere else').waitFor();
    await one.getByRole('button', { name: 'Keep mine as a copy' }).click();
    await one.locator('.world-name', { hasText: 'First (my copy)' }).waitFor();
    await toList(one); await card(one, 'First').last().waitFor();
    const row = one.locator('.world-card').filter({ has: one.locator('.world-card-name', { hasText: /^First$/ }) });
    await row.getByRole('button').click(); await one.getByRole('menuitem', { name: 'Delete' }).click();
    await two.getByText('was deleted somewhere else').waitFor();
    await two.getByRole('button', { name: /2D map/ }).click(); await two.waitForTimeout(700);
    assert(!(await cards(one)).includes('First'), 'the other tab does not bring it back');
    await one.getByText('Recently deleted (1)').click();
    await one.getByRole('button', { name: /^Restore/ }).click(); await row.waitFor();
    await two.locator('.world-status.saved').waitFor();
  },
  async 'rename, duplicate, delete and restore by keyboard'() {
    const { open } = await visitor({ old: seeded });
    const page = await open();
    const more = page.getByRole('button', { name: 'More for First' });
    await more.focus(); await page.keyboard.press('Enter');
    await page.keyboard.press('Enter'); await page.keyboard.type('Renamed by keyboard'); await page.keyboard.press('Enter');
    await card(page, 'Renamed by keyboard').waitFor();
    await page.getByRole('button', { name: 'More for Renamed' }).focus(); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await card(page, 'Renamed by keyboard copy').waitFor();
    await page.getByRole('button', { name: 'More for Renamed by keyboard copy' }).focus(); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter');
    await page.getByText('Recently deleted (1)').waitFor();
    await page.locator('.world-toast').getByRole('button', { name: 'Undo' }).click();
    await card(page, 'Renamed by keyboard copy').waitFor();
    await card(page, 'Renamed by keyboard').last().locator('.world-card-open').focus(); await page.keyboard.press('Enter');
    await page.locator('button.world-name').focus(); await page.keyboard.press('Enter'); await page.keyboard.type('Inside'); await page.keyboard.press('Enter');
    await page.locator('button.world-name', { hasText: 'Inside' }).waitFor();
    const download = page.waitForEvent('download');
    await page.locator('.work-nav-top').getByText('Export').click(); await page.getByText('Download project file').click();
    assert.equal((await download).suggestedFilename(), 'Inside.json');
    await page.reload(); await page.locator('button.world-name', { hasText: 'Inside' }).waitFor();
  },
  async 'Earth keeps its view and can become a world; a CSV there starts one'() {
    const { open } = await visitor();
    const page = await open('#earth');
    await page.getByRole('button', { name: '2D map' }).click(); await page.waitForTimeout(600);
    await page.reload(); await page.locator('button[aria-pressed=true]', { hasText: '2D map' }).waitFor();
    await drop(page, 'my numbers.csv', 'code,score\nUSA,3\nFRA,4\n', 'text/csv');
    await page.locator('.csv-preview').waitFor(); assert.match(await page.locator('.world-name').textContent(), /my numbers/);
    await page.locator('.csv-preview').getByRole('button', { name: /import/i }).last().click();
    await saved(page); await page.waitForURL(/#w=/);
    await toList(page); assert.deepEqual(await cards(page), ['my numbers']);
  },
  async 'the last edit survives closing the tab at once'() {
    const { open } = await visitor({ old: seeded });
    const page = await open();
    await card(page, 'First').locator('.world-card-open').click(); await saved(page);
    await page.getByRole('button', { name: '3D globe' }).click();
    const hash = new URL(page.url()).hash;
    await page.close({ runBeforeUnload: true });
    const again = await open(hash);
    await again.locator('button[aria-pressed=true]', { hasText: '3D globe' }).waitFor();
  },
  async 'a browser that will not save keeps working and says so'() {
    const { context, open } = await visitor();
    await context.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: { open() { throw new Error('blocked'); } } }); });
    const page = await open('#new');
    await page.getByRole('button', { name: /today’s borders|Start blank/i }).click();
    await page.getByRole('button', { name: '2D map' }).click();
    await page.getByText('could not be saved in this browser').waitFor();
    await page.locator('.world-back').click();
    await page.getByText('These changes are not saved').waitFor();
    await page.getByRole('button', { name: 'Leave without saving' }).click();
    await page.getByText('is not letting').waitFor();
  },
  async 'the downloaded web page is still only a viewer'() {
    const { context, open } = await visitor({ old: seeded });
    const page = await open();
    await card(page, 'First').locator('.world-card-open').click(); await saved(page);
    await page.locator('.work-nav-top').getByText('Export').click();
    const download = page.waitForEvent('download', { timeout: 60000 });
    await page.getByRole('button', { name: /interactive/i }).first().click();
    const file = await download; assert.match(file.suggestedFilename(), /^First.*\.html$/i);
    const path = `${tmpdir()}/${APP.slug}-worlds-check-${process.pid}.html`; await file.saveAs(path);
    const viewer = await context.newPage(); viewer.on('pageerror', (error) => failures.push(`exported page: ${error.message}`));
    await viewer.goto(`file://${path}`);
    await viewer.getByRole('button', { name: '2D map' }).waitFor(); await viewer.waitForTimeout(1500);
    if (process.env.SHOTS) await viewer.screenshot({ path: `${process.env.SHOTS}/${APP.slug}-export.png` });
    assert.equal(await viewer.locator('.worlds-head, .world-bar, .altera-workflow, .save-warning').count(), 0);
    rmSync(path);
  },
  async 'phone width, light and dark'() {
    for (const colorScheme of ['light', 'dark']) {
      const { open } = await visitor({ old: { ...seeded, 'idg-project:p2': project('Second') }, colorScheme, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const page = await open();
      await page.locator('.world-card').first().waitFor();
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(await wide() <= 0);
      await card(page, 'First').locator('.world-card-open').tap(); await saved(page);
      assert(await wide() <= 0);
      const box = await page.locator('.world-status').boundingBox(); assert(box.x + box.width <= 390, 'the save state is on screen');
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${APP.slug}-phone-${colorScheme}.png` });
    }
  }
};

if (APP.pictures) Object.assign(checks, {
  async 'a second picture is a second world, and unfinished imports wait'() {
    const { open } = await visitor({ old: { 'idg-project:w': project('Old', { alteraWorld: grid('Kept', '#e76f51'), timeline: { label: 'T', years: ['1'], values: {}, series: { T: { years: ['1'], values: {} } } } }) } });
    const page = await open();
    await card(page, 'Kept').waitFor();
    await page.getByRole('button', { name: '+ New world' }).click();
    await page.locator('.altera-example-card').first().click();
    await page.locator('.altera-step.active', { hasText: 'distort' }).waitFor({ timeout: 40000 });
    await page.waitForURL(/#w=/); await page.locator('.world-status.saved').waitFor(); await page.waitForTimeout(900);
    await toList(page); await card(page, 'Rice').getByText('Draft').waitFor();
    await card(page, 'Rice').locator('.world-card-open').click();
    await page.locator('.altera-step.active', { hasText: 'distort' }).waitFor({ timeout: 40000 });
    await page.getByRole('button', { name: /Detect polities|Extract|Continue|Next/i }).last().click();
    await page.locator('.altera-world-title').waitFor({ timeout: 60000 });
    await page.locator('.altera-world-title').fill('My Rice'); await page.waitForTimeout(1200);
    await page.reload();
    await page.locator('.altera-world-title').waitFor({ timeout: 40000 });
    assert.equal(await page.locator('.altera-world-title').inputValue(), 'My Rice');
    await page.getByRole('button', { name: 'Finish →' }).click();
    await page.locator('button.world-name', { hasText: 'My Rice' }).waitFor({ timeout: 60000 });
    assert.equal(await page.locator('.timeline-dock').count(), 0, 'nothing carries over from the other world');
    await toList(page); assert.deepEqual((await cards(page)).sort(), ['Kept', 'My Rice']);
  },
  async 'border edits wait, and replacing a picture can be undone'() {
    const { open } = await visitor({ old: { 'idg-project:w': project('Old', { name: 'Old', points: [{ id: 'p', lat: 1, lng: 1, name: 'P' }], alteraWorld: grid('Old', '#e76f51'), data: { polity_1: { color: '#e76f51', fields: [{ k: 'army', v: '9' }] } } }) } });
    const page = await open();
    await card(page, 'Kept').or(page.locator('.world-card')).first().waitFor();
    await page.locator('.world-card-open').click(); await saved(page);
    const borders = page.locator('.work-nav-top').getByText('Borders');
    await borders.click(); await page.getByText('Norland').first().waitFor({ timeout: 40000 });
    await page.getByText('Norland').first().click();
    const name = page.locator('.altera-polity-panel input[type=text]').filter({ visible: true });
    const count = await name.count(); let field;
    for (let i = 0; i < count; i++) if (await name.nth(i).inputValue() === 'Norland') field = name.nth(i);
    await field.fill('Newland'); await field.press('Tab'); await page.waitForTimeout(1200);
    await toList(page); await page.getByText('Unfinished border edits').waitFor();
    await page.locator('.world-card-open').click(); await borders.click();
    await page.getByRole('button', { name: 'Continue' }).click(); await page.getByText('Newland').first().waitFor({ timeout: 40000 });
    await page.getByRole('button', { name: 'Apply borders' }).click(); await saved(page);
    await borders.click(); await page.getByText('Newland').first().waitFor({ timeout: 40000 });
    await page.getByRole('button', { name: 'Replace map picture' }).click();
    await page.getByRole('button', { name: 'Replace this one' }).click();
    await page.locator('.altera-example-card').last().click();
    await page.locator('.altera-step.active', { hasText: 'distort' }).waitFor({ timeout: 40000 });
    await page.getByRole('button', { name: /Detect polities|Extract|Continue|Next/i }).last().click();
    await page.getByRole('button', { name: 'Apply borders' }).click({ timeout: 60000 });
    await page.getByText('Undo brings the old one back').waitFor({ timeout: 60000 });
    const stored = () => page.evaluate(async (db) => { const open = indexedDB.open(db); await new Promise((r) => { open.onsuccess = r; }); const all = open.result.transaction('documents').objectStore('documents').getAll(); await new Promise((r) => { all.onsuccess = r; }); return JSON.parse(all.result.find((d) => d.id !== 'earth').json); }, APP.db);
    await saved(page); await page.waitForTimeout(600);
    const replaced = await stored(); assert(!JSON.stringify(replaced.data).includes('army')); assert.equal(replaced.points.length, 1);
    assert.equal(await page.locator('button.world-name').textContent(), 'Old', 'the world keeps its name');
    await page.keyboard.press('Control+z'); await page.waitForTimeout(700); await saved(page);
    const back = await stored(); assert(JSON.stringify(back.data).includes('army')); assert.equal(back.alteraWorld.polities[0].name, 'Newland');
  }
});

if (APP.slug === 'terra-cognita') Object.assign(checks, {
  async 'historical borders are kept, shared and exported'() {
    const { context, open } = await visitor();
    const page = await open('#');
    await page.getByRole('button', { name: /Start blank/ }).click(); await saved(page);
    await drop(page, 'steel.csv', 'code,1950,2000\nUSA,5,6\nUSSR,3,\nRUS,,4\n', 'text/csv');
    await page.getByRole('button', { name: 'Import data' }).click();
    await page.getByText(/need Historical borders/).waitFor();
    await page.getByLabel('Historical borders').check();
    await page.getByRole('link', { name: /Cliopatria/ }).waitFor(); await page.waitForTimeout(1500); await saved(page);
    await page.reload(); await page.getByRole('link', { name: /Cliopatria/ }).waitFor();
    assert(await page.getByLabel('Historical borders').isChecked(), 'kept after a reload');
    if (process.env.SHOTS) { await page.waitForTimeout(2000); await page.screenshot({ path: `${process.env.SHOTS}/${APP.slug}-borders.png` }); }
    await page.locator('.work-nav-top').getByText('Export').click();
    const download = page.waitForEvent('download', { timeout: 60000 });
    await page.getByRole('button', { name: /interactive/i }).first().click();
    const path = `${tmpdir()}/${APP.slug}-borders-check-${process.pid}.html`; await (await download).saveAs(path);
    const viewer = await context.newPage(); viewer.on('pageerror', (error) => failures.push(`exported page: ${error.message}`));
    await viewer.goto(`file://${path}`); await viewer.getByRole('link', { name: /Cliopatria/ }).waitFor();
    rmSync(path);
    links.borders = await encodeState({ data: {}, destination: 'create', view: 'map', detail: 'countries', sources: {}, choropleth: {}, layers: {}, mapColors: {}, timeline: { label: 'Steel', years: ['1950'], values: { USA: { 1950: '5' } }, series: { Steel: { years: ['1950'], values: { USA: { 1950: '5' } } } }, borders: true } }, { viewOnly: true });
    await (await open('#m=borders')).getByRole('link', { name: /Cliopatria/ }).waitFor();
  },
  async 'the server makes files of a link without keeping a map'() {
    links.file = await encodeState({ data: field(1), destination: 'create', view: 'map', detail: 'countries', sources: {}, choropleth: {}, layers: {}, mapColors: {} }, { meta: { title: 'To file' } });
    const { open } = await visitor();
    const make = (page) => page.waitForFunction(() => window.__TC_EXPORTER__).then(() => page.evaluate(() => window.__TC_EXPORTER__({ format: 'png', size: 1 })));
    const page = await open('?export=1#m=file'), file = await make(page);
    assert.match(file.name, /^To-file-map-.*\.png$/, JSON.stringify(file).slice(0, 200)); assert(file.length > 1000);
    assert.match(page.url(), /#m=file$/);
    assert.match((await make(await open('?export=1#m=gone'))).error, /expired/);
    const list = await open('#'); await list.getByRole('button', { name: /Start blank/ }).waitFor();
  },
  async 'a map shows beside an assistant’s chat, where there is no storage'() {
    links.abcdefghijkmnpqrstuv = await encodeState({ data: field(1), destination: 'create', view: 'map', detail: 'countries', sources: {}, choropleth: {}, layers: {}, mapColors: {} }, { viewOnly: true, meta: { title: 'Beside the chat' } });
    const { mapView, MAP_VIEW } = await import('../worker/mapView.js');
    const { context, open } = await visitor();
    const { origin } = new URL(base), cors = { 'Access-Control-Allow-Origin': '*' };
    await context.route('**/viewer-shell', async (route) => route.fulfill({ response: await context.request.get(`${origin}/viewer-shell.html`), headers: { ...cors, 'Content-Type': 'text/html' } }));
    await context.route('**/api/maps/abc*', (route) => route.fulfill({ headers: cors, json: { state: links.abcdefghijkmnpqrstuv } }));
    const page = await open('/../about');
    await page.evaluate((html) => {
      const frame = document.createElement('iframe');
      frame.setAttribute('sandbox', 'allow-scripts'); frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9999';
      addEventListener('message', ({ data, source }) => {
        if (data.method === 'ui/initialize') source.postMessage({ jsonrpc: '2.0', id: data.id, result: { hostContext: { theme: 'dark' } } }, '*');
        if (data.method === 'ui/notifications/initialized') source.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { id: 'abcdefghijkmnpqrstuv' } } }, '*');
      });
      frame.srcdoc = html; document.body.append(frame);
    }, mapView(MAP_VIEW, origin).text);
    const frame = page.frameLocator('iframe');
    await frame.getByText('Beside the chat').waitFor(); await frame.getByRole('button', { name: /Open in Terra Cognita/ }).waitFor();
    assert.equal(await frame.locator('html').getAttribute('data-theme'), 'dark');
  }
});

// A few at a time: each draws a globe without a graphics card.
const queue = Object.entries(checks).filter(([name], i) => (parts ? i % parts === part - 1 : !only || name.includes(only)));
let passed = true;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, run] = next, started = Date.now();
    try { await run(); console.log(`PASS ${name} (${Math.round((Date.now() - started) / 1000)}s)`); } catch (error) {
      passed = false; console.log(`FAIL ${name}\n     ${String(error.stack).split('\n').slice(0, 10).join('\n     ')}`);
    }
  }
}));
await browser.close(); await server.close();
for (const failure of failures) console.log(`FAIL ${failure}`);
process.exit(passed && !failures.length ? 0 : 1);

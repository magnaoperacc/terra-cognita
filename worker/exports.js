import { MapError } from './buildMap.js';
import { newId } from './maps.js';

// Files made from a map. The app's own exporter makes them, in a browser that
// Cloudflare runs (Browser Rendering), so they match what a person would export.
// Browser time is billed: worker/budget.js limits how many are made each day.

const KEEP_DAYS = 7;
const MAX_BYTES = 24 * 1024 * 1024; // KV stores at most 25 MB in one value.
const TIME_LIMIT = 100_000;
const CHUNK = 900_000; // Base64 characters read at once. A multiple of 4, so that each piece decodes alone.

export const FILE_TYPES = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webm: 'video/webm', html: 'text/html; charset=utf-8' };

const decode = (base64) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** Runs the exporter that src/exportService.js offers at /app?export=1, here and in Terra Historica. */
async function render(env, url, options) {
  const { default: puppeteer } = await import('@cloudflare/puppeteer');
  let browser;
  try { browser = await puppeteer.launch(env.BROWSER); }
  catch (error) { console.error(error); throw new MapError('Too many files are being made right now. Try again in a minute.'); }
  let timer;
  const work = async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1400, height: 860 });
    // Without animations, the view is where it should be as soon as it is drawn.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('!!window.__TC_EXPORTER__', { timeout: 30_000 });
    const file = await page.evaluate((wanted) => window.__TC_EXPORTER__(wanted), options);
    if (file.error) throw new MapError(`The file could not be made: ${file.error}`);
    if (file.length * 0.75 > MAX_BYTES) throw new MapError(`The file is too large to keep (${Math.round(file.length * 0.75 / 1048576)} MB). Make a smaller one, or export it from the map itself.`);
    const parts = [];
    for (let at = 0; at < file.length; at += CHUNK) parts.push(decode(await page.evaluate((from, to) => window.__TC_EXPORT_FILE__.slice(from, to), at, at + CHUNK)));
    return { ...file, bytes: await new Blob(parts).arrayBuffer() };
  };
  try {
    return await Promise.race([work(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(new MapError('Making the file took too long. Use fewer years, a smaller size or the flat map, or export it from the map itself.')), TIME_LIMIT);
    })]);
  } finally { clearTimeout(timer); await browser.close().catch(() => {}); }
}

/** Makes a file from the map at the address `map`, in either app, keeps it for a week and answers `{ url, name, type, size, preview, view }`. */
export async function exportFile(env, { origin, map, options, caller }) {
  const budget = env.BUDGET && env.BUDGET.getByName('maps');
  // `RENDER` stands in for the browser in tests.
  if (!budget || !env.MAPS || !(env.BROWSER || env.RENDER)) throw new MapError('This copy of Terra Suite cannot make files. Open the map and use its Export panel.');
  const full = 'No more files can be made today. Open the map and use its Export panel instead.';
  if (!await budget.reserveExport({ ...caller, runs: 1, bytes: 0 })) throw new MapError(full);
  const file = await (env.RENDER || render)(env, map, options);
  if (!await budget.reserveExport({ ...caller, runs: 0, bytes: file.bytes.byteLength })) throw new MapError(full);
  const key = newId(), extension = file.name.split('.').at(-1);
  await env.MAPS.put(`file:${key}`, file.bytes, { expirationTtl: KEEP_DAYS * 86400, metadata: { name: file.name } });
  return { url: `${origin}/api/exports/${key}.${extension}`, name: file.name, type: FILE_TYPES[extension], size: file.bytes.byteLength, preview: file.preview, view: file.view, days: KEEP_DAYS };
}

/** `GET /api/exports/<id>.<type>` */
export async function serveExport(env, id, extension) {
  const { value, metadata } = env.MAPS ? await env.MAPS.getWithMetadata(`file:${id}`, 'arrayBuffer') : {};
  if (!value || !metadata?.name?.endsWith(`.${extension}`)) return new Response('This file was not found. Files are deleted after a week.', { status: 404 });
  return new Response(value, { headers: {
    'Content-Type': FILE_TYPES[extension],
    // A page from this address could act as the site itself, so it is only ever saved.
    'Content-Disposition': `${extension === 'html' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(metadata.name)}`,
    'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=86400'
  } });
}

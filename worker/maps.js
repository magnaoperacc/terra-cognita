import { fromBase64Url } from '../src/share.js';

// Saved maps. Each is written once and never changed, so a link keeps showing
// what it showed when it was sent; editing a map saves a new one.

const DAY = 24 * 60 * 60;
// A map is kept for at least a year after it was last opened. Its clock is
// restarted at most once a month, so opening a popular map is not a write.
const KEEP = 400 * DAY;
const RENEW_AFTER = 30 * DAY;

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
export const MAP_ID = /^[a-km-np-z2-9]{20}$/;

/** 100 random bits, in letters and digits that survive being read aloud or auto-linked. */
function newId() {
  return [...crypto.getRandomValues(new Uint8Array(20))].map((byte) => ALPHABET[byte & 31]).join('');
}

const now = () => Math.floor(Date.now() / 1000);
const put = (store, id, text) => store.put(id, text, { expirationTtl: KEEP, metadata: { renewed: now() } });

/** `state` is the encoded document; `spec` is the request an AI assistant made it from, for later edits. */
export async function saveMap(store, { state, spec }) {
  const id = newId();
  await put(store, id, JSON.stringify({ state, spec }));
  return id;
}

export async function openMap(store, id, waitUntil = (promise) => promise) {
  if (!MAP_ID.test(id)) return null;
  const { value, metadata } = await store.getWithMetadata(id, 'text');
  if (value == null) return null;
  // Failing to extend a map's life is no reason to refuse to show it.
  if (now() - (metadata?.renewed || 0) > RENEW_AFTER) waitUntil(put(store, id, value).catch(() => {}));
  return JSON.parse(value);
}

/** The id in a link or a bare id, or null. */
export function mapIdFrom(text) {
  const id = String(text ?? '').trim().replace(/^.*#m=/, '');
  return MAP_ID.test(id) ? id : null;
}

const json = (value, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

const MAX_STATE = 8 * 1024 * 1024;
const MAX_UNPACKED = 32 * 1024 * 1024; // What decodeState will open.

/** The body as text, or null once it passes the limit, whatever its headers claimed. */
async function readLimited(request) {
  if (Number(request.headers.get('content-length')) > MAX_STATE) return null;
  const decoder = new TextDecoder();
  let size = 0, body = '';
  for await (const chunk of request.body || []) {
    size += chunk.length;
    if (size > MAX_STATE) return null;
    body += decoder.decode(chunk, { stream: true });
  }
  return body + decoder.decode();
}

/** Only maps are stored: whole, small enough to open again, and in the app's own format. */
async function isMap(state) {
  try {
    const stream = new Blob([fromBase64Url(state)]).stream().pipeThrough(new DecompressionStream('gzip'));
    let size = 0, start = '';
    for await (const chunk of stream) {
      if (start.length < 6) start += new TextDecoder().decode(chunk.subarray(0, 6));
      size += chunk.length;
      if (size > MAX_UNPACKED) return false;
    }
    return start.startsWith('{"v":1');
  } catch { return false; }
}

/** `POST /api/maps` saves an encoded map and answers `{ id }`; `GET /api/maps/<id>` answers `{ state }`. */
export async function mapsApi(request, env, waitUntil) {
  const url = new URL(request.url), id = url.pathname.match(/^\/api\/maps\/([^/]+)$/)?.[1];
  if (id) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
    const saved = env.MAPS && await openMap(env.MAPS, id, waitUntil);
    return saved ? json({ state: saved.state }) : json({ error: 'Map not found' }, 404);
  }
  if (url.pathname !== '/api/maps') return json({ error: 'Not found' }, 404);
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  // Other websites must not save maps through their visitors.
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Not allowed from here' }, 403);
  if (!env.MAPS) return json({ error: 'This copy of the site cannot save maps' }, 503);
  const key = request.headers.get('cf-connecting-ip') || 'unknown';
  if (env.SHARE_LIMIT && !(await env.SHARE_LIMIT.limit({ key })).success) return json({ error: 'Too many maps' }, 429);
  const state = await readLimited(request);
  if (state === null) return json({ error: 'The map is too large' }, 413);
  if (!await isMap(state)) return json({ error: 'Not a map' }, 400);
  return json({ id: await saveMap(env.MAPS, { state }) }, 201);
}

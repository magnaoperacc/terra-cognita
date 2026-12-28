// Saved maps. Each is written once and never changed, so a link keeps showing
// what it showed when it was sent; editing a map saves a new one.

const DAY = 24 * 60 * 60;
// A map is kept for at least 90 days after it was last opened. Its clock is
// restarted at most once a month, so opening a popular map is not a write.
const KEEP = 120 * DAY;
const RENEW_AFTER = 30 * DAY;

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
export const MAP_ID = /^[a-km-np-z2-9]{20}$/;

/** 100 random bits, in letters and digits that survive being read aloud or auto-linked. */
function newId() {
  return [...crypto.getRandomValues(new Uint8Array(20))].map((byte) => ALPHABET[byte & 31]).join('');
}

const now = () => Math.floor(Date.now() / 1000);
const put = (store, id, text) => store.put(id, text, { expirationTtl: KEEP, metadata: { renewed: now() } });

/** `state` is what a #d= link would carry; `spec` is the request that made it, for later edits. */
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

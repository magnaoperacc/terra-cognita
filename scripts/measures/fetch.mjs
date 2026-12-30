// Downloads for the measure catalogs: a few at a time, retried, and kept in a
// folder so that a long run can be stopped and picked up again.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function downloader(folder, { parse = JSON.parse, slim = (value) => value, tries = 4, timeout = 90000 } = {}) {
  return async function get(url) {
    const file = join(folder, `${createHash('sha1').update(url).digest('hex')}.json`);
    try { return JSON.parse(await readFile(file, 'utf8')); } catch { /* Not downloaded yet. */ }
    let failure;
    for (let attempt = 0; attempt < tries; attempt++) {
      if (attempt) await new Promise((done) => setTimeout(done, 1000 * 3 ** attempt));
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const value = slim(parse(await response.text()));
        await mkdir(folder, { recursive: true });
        await writeFile(`${file}.tmp`, JSON.stringify(value));
        await rename(`${file}.tmp`, file);
        return value;
      } catch (error) { failure = error; }
    }
    throw new Error(`${url}: ${failure.message}`);
  };
}

/** Runs `work` over `items`, `size` at a time. A failure is returned in place, not thrown. */
export async function pool(items, size, work, onDone = () => {}) {
  const results = new Array(items.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const i = next++;
      try { results[i] = await work(items[i], i); } catch (error) { results[i] = { error: error.message }; }
      onDone(++done, items.length);
    }
  }));
  return results;
}

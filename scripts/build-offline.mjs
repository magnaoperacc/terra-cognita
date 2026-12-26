// Post-build step for the self-contained offline HTML.
// vite-plugin-singlefile already inlined JS/CSS; this script embeds the registered
// geography assets (gzip+base64) and a decoder that exposes them as
// promises on window.__IDG_DATA__, which src/geo.js checks before fetching.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_FILES } from '../src/datasets.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const DATASETS = Object.fromEntries(Object.entries(DATA_FILES).map(([key, path]) => [key, `public/${path}`]));

const payloads = {};
for (const [name, path] of Object.entries(DATASETS)) {
  const raw = readFileSync(resolve(root, path));
  payloads[name] = gzipSync(raw, { level: 9 }).toString('base64');
  console.log(`  ${name}: ${(raw.length / 1048576).toFixed(2)} MB -> ${(payloads[name].length / 1048576).toFixed(2)} MB b64`);
}

const loader = `<script>
(function () {
  var P = ${JSON.stringify(payloads)};
  function decode(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var ds = new DecompressionStream('gzip');
    return new Response(new Blob([bytes]).stream().pipeThrough(ds))
      .arrayBuffer()
      .then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }
  window.__IDG_DATA__ = {};
  Object.keys(P).forEach(function (k) {
    var promise = null;
    Object.defineProperty(window.__IDG_DATA__, k, {
      get: function () { if (!promise) promise = decode(P[k]); return promise; }
    });
  });
})();
</script>`;

const htmlPath = resolve(root, 'dist-offline/index.html');
let html = readFileSync(htmlPath, 'utf8');
if (!html.includes('<head>')) throw new Error('No <head> found in dist-offline/index.html');
html = html.replace('<head>', '<head>' + loader);

// Public favicon assets are not copied in offline mode. Inline them so opening
// the deliverable from file:// never triggers a secondary filesystem request.
const inlineAsset = (path, mime) => `data:${mime};base64,${readFileSync(resolve(root, path)).toString('base64')}`;
html = html
  .replace(/\.?\/favicon\.svg/, inlineAsset('public/favicon.svg', 'image/svg+xml'))
  .replace(/\.?\/favicon\.ico/, inlineAsset('public/favicon.ico', 'image/x-icon'))
  .replace(/\.?\/favicon-32\.png/, inlineAsset('public/favicon-32.png', 'image/png'))
  .replace(/\.?\/favicon-16\.png/, inlineAsset('public/favicon-16.png', 'image/png'))
  .replace(/\.?\/apple-touch-icon\.png/, inlineAsset('public/apple-touch-icon.png', 'image/png'));

const outPath = resolve(root, 'dist-offline/Terra Cognita (offline).html');
writeFileSync(outPath, html);
console.log(`WROTE ${outPath} (${(html.length / 1048576).toFixed(2)} MB)`);

// Copy buttons: the clipboard helper, the reusable control, and every place
// the app asks someone to copy a link, command, or example.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { copyText } from '../src/ui/common/copyText.js';

const exact = '  keep leading and trailing space  \nline two\n';

{
  const written = [];
  const ok = await copyText(exact, {
    navigator: { clipboard: { writeText: async (value) => { written.push(value); } } }
  });
  assert.equal(ok, true);
  assert.deepEqual(written, [exact], 'clipboard copy keeps the exact text');
  console.log('PASS navigator.clipboard.writeText copies the exact text');
}

{
  const written = [];
  const area = {
    value: '',
    style: {},
    setAttribute() {},
    select() { this.selected = true; },
    setSelectionRange() {}
  };
  const ok = await copyText(exact, {
    navigator: { clipboard: { writeText: async () => { throw new Error('denied'); } } },
    document: {
      createElement: () => area,
      body: { appendChild() {}, removeChild() {} },
      execCommand: (command) => { written.push([command, area.value]); return true; }
    }
  });
  assert.equal(ok, true);
  assert.deepEqual(written, [['copy', exact]], 'fallback copies the exact text when the clipboard API fails');
  console.log('PASS fallback copy keeps the exact text');
}

{
  const ok = await copyText(exact, { navigator: {}, document: undefined });
  assert.equal(ok, false, 'copy reports failure when neither path works');
  console.log('PASS copy reports failure when nothing can write');
}

const vite = await createServer({ configFile: false, esbuild: { jsx: 'automatic' }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { CopyButton, CopyableBlock } = await vite.ssrLoadModule('/src/ui/common/CopyButton.jsx');
  const button = renderToStaticMarkup(h(CopyButton, { text: exact }));
  assert.match(button, /aria-label="Copy"/);
  assert.match(button, /aria-live="polite"/);
  assert.match(button, /<svg[\s>]/, 'the idle control shows a clipboard icon');
  assert(!button.includes('Copied'), 'the idle control does not yet say Copied');

  const block = renderToStaticMarkup(h(CopyableBlock, { text: exact }, exact));
  assert.match(block, /class="copyable-block"/);
  assert.match(block, /<pre[\s>]/);
  assert.match(block, /aria-label="Copy"/);
  assert(block.includes(exact.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')) || block.includes('keep leading and trailing space'), 'the block shows the text it copies');

  const code = renderToStaticMarkup(h(CopyableBlock, { as: 'code', text: 'https://terracognita.magnaopera.cc/mcp' }));
  assert.match(code, /<code[\s>]/);
  assert(code.replace(/<[^>]+>/g, '').includes('https://terracognita.magnaopera.cc/mcp'));
  console.log('PASS CopyButton and CopyableBlock render the idle copy control');

  const Support = (await vite.ssrLoadModule('/src/site/Support.jsx')).default;
  const McpDocs = (await vite.ssrLoadModule('/src/site/McpDocs.jsx')).default;
  const support = renderToStaticMarkup(h(Support, { path: '/support' }));
  const docs = renderToStaticMarkup(h(McpDocs, { path: '/docs/mcp' }));
  for (const [name, html, needle] of [
    ['Support', support, 'https://terracognita.magnaopera.cc/mcp'],
    ['MCP docs', docs, 'https://terracognita.magnaopera.cc/mcp']
  ]) {
    assert(html.replace(/<[^>]+>/g, '').includes(needle), `${name} still shows the MCP address`);
    assert(html.includes('aria-label="Copy"'), `${name} has a copy control`);
    assert(html.includes('copyable-block'), `${name} wraps copyable text in a block`);
  }
  const preCount = (docs.match(/<pre[\s>]/g) || []).length;
  const preBlocks = (docs.match(/class="copyable-block"/g) || []).length;
  assert.equal(preCount, preBlocks, 'every MCP docs pre sits in a copyable block');
  assert((docs.match(/copyable-block-code/g) || []).length >= 3, 'the MCP addresses themselves can be copied');
  console.log('PASS Support and the MCP docs expose copy controls for pasteable text');
} finally {
  await vite.close();
}

const srcRoot = new URL('../src/', import.meta.url);
const files = readdirSync(srcRoot, { recursive: true }).filter((name) => /\.jsx?$/.test(name));
const rawPre = files.filter((name) => {
  if (name === 'ui/common/CopyButton.jsx') return false;
  return /<pre[\s>]/.test(readFileSync(new URL(name, srcRoot), 'utf8'));
});
assert.deepEqual(rawPre, [], 'every <pre> in the app is wrapped by CopyableBlock');

const docsSource = readFileSync(new URL('../src/site/McpDocs.jsx', import.meta.url), 'utf8');
const supportSource = readFileSync(new URL('../src/site/Support.jsx', import.meta.url), 'utf8');
const adminSource = readFileSync(new URL('../src/ui/panels/AdminPortal.jsx', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
assert(docsSource.includes('CopyableBlock'), 'MCP docs use CopyableBlock');
assert(supportSource.includes('CopyableBlock'), 'Support uses CopyableBlock');
assert(adminSource.includes('CopyableBlock'), 'the admin portal uses CopyableBlock');
assert(appSource.includes('copyText'), 'share-link copying uses the shared helper');
assert(appSource.includes('CopyableBlock') || appSource.includes('CopyButton'), 'the pending share link has a copy control');
console.log('PASS copy controls cover docs, support, admin, and share links');

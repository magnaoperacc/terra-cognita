// Writes worker/icon.js: the logo the MCP server sends. Claude reads only an
// inline PNG or JPEG of 64 to 128 px and under 10 KB, and drops everything the
// server says about itself past about 16,000 characters.
// Usage: node scripts/mcp-icon.mjs <a 128 px PNG of public/mcp-logo.svg>
import { readFile, writeFile } from 'node:fs/promises';

const png = await readFile(process.argv[2]);
if (png.readUInt32BE(16) !== 128 || png.length > 10_000) throw new Error('Expected a PNG 128 px wide and under 10 KB.');
await writeFile(new URL('../worker/icon.js', import.meta.url),
  `// Made by scripts/mcp-icon.mjs from public/mcp-logo.svg. Do not edit.\nexport const ICON = 'data:image/png;base64,${png.toString('base64')}';\n`);

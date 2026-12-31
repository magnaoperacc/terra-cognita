// The title and description of each public page, for the browser tab, search
// results and shared links. Search results cut titles off after about 60
// characters and descriptions after about 155. scripts/seo.mjs puts them in the
// hosted pages and lists the same pages in the sitemap.
export const APP_NAME = 'Terra Cognita';
export const ORIGIN = 'https://terracognita.magnaopera.cc';

export const PAGE_META = {
  '/': {
    title: 'Terra Cognita: make a world map from your own data',
    description: 'Turn a CSV into an interactive world map. Color countries, states or provinces, play it by year, and share it in 2D or on a 3D globe. Free, no account.'
  },
  '/about': {
    title: 'About Terra Cognita, a free world map maker',
    description: 'Why Terra Cognita exists, who makes it, and where its geography and data come from. A free mapping app by Magna Opera.'
  },
  '/support': {
    title: 'Terra Cognita help: importing data, maps and sharing',
    description: 'How to import a CSV, color a map, use timelines and the 3D globe, export and share in Terra Cognita, and what to do when something looks wrong.'
  },
  '/docs/mcp': {
    title: 'Terra Suite MCP: make maps with an AI assistant',
    description: 'Set up the Terra Suite MCP in Claude, ChatGPT, Cursor, VS Code and other clients, then ask for a map. Includes a reference for every tool.'
  }
};

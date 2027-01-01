# Terra Cognita

**Use it at [terracognita.magnaopera.cc](https://terracognita.magnaopera.cc/).**

A [Magna Opera](https://magnaopera.cc/) project for coloring geographic regions, attaching data, and exploring the same state on a 3D globe or projected 2D map.

## Run and verify

Requires Node.js 22.6 or newer and npm. CI runs Node 22.

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
npm run build:offline
npm run verify:offline
```

- `npm run prepare:geography` regenerates runtime geography from the checked-in Natural Earth sources.
- `npm run prepare:hero` regenerates the landing page's coarse land outline (`src/site/hero-land.json`).
- Hosted deployments must rewrite unknown paths to `index.html`. If they cannot, use `?p=/about`-style routing.
- The single-file offline build is written to `dist-offline/Terra Cognita (offline).html` and opens directly into the workspace. Only `npm run build:offline` makes it. The hosted app has no button that downloads the workspace; its **Download interactive map** button saves one view-only map.
- `npm run build` also writes `dist/mcp-data/`, which the MCP server reads. To run the server locally, build, then `npx wrangler dev`. Share links need it too: `npm run dev` and `npm start` have nowhere to save maps.
- `npm run build` also writes `dist/viewer-shell.html`, which that button needs. Deploy the whole of `dist/`.

## Product

- A list of maps, each separate and saved as you work, with rename, duplicate, download, delete, and 30 days to restore.
- **Explore** has country guides and maps of thousands of World Bank and UN measures by year, with search, two-indicator comparisons and optional historical borders. Any of it can be saved as a map.
- Synchronized 3D globe and 2D map, with automatic 2D fallback when WebGL is unavailable.
- Country and first-order subdivision views everywhere (**View → Detail**), plus rivers, lakes, borders, search, manual colors, labels, undo/redo, and persistence.
- An area of focus: one country, subdivision, or region — or a longitude/latitude rectangle drawn on the 2D map or the globe — is marked as the map's subject. Its boundary is outlined, everything around it is dimmed, and both views fly to frame it. The focus travels with saved maps, share links, project files, and images.
- Six 2D projections: Equirectangular, Mercator, Natural Earth, Robinson, Winkel Tripel, and Van der Grinten.
- CSV/JSON import and export, numeric and categorical choropleths, custom color ranges, live legends, and downloadable CSV templates. Linear, quantile, and log scales apply to sequential ramps; a diverging ramp (including a custom range with a middle color) is always linear on each side of its midpoint.
- Wide-CSV timelines: region codes in the first column and years in the header. Playback reuses the normal data-coloring pipeline and locks the scale across all years by default. **Replace series** and **Add series** say which they do, and the dock picks between the measures that have been imported.
- A switch over the map for ordinary multi-column data, so GDP and Population are one click apart. It appears only when there is a choice to make: two or more fields, and no timeline loaded — a timeline's measure is chosen in the dock instead.
- A per-field unit shown in front of displayed numbers, in the legend, the value labels, and the tooltip.
- Numbers on the map are optional, and follow whichever field is coloured — a timeline or an ordinary imported column.
- PNG, JPEG, animated GIF, and WebM export, with optional title/source, legend, year, and focus highlight. Animations have independent timing and optional globe spin; unsupported WebM falls back to GIF.
- CSV mapping previews and drag-and-drop imports, latitude/longitude points, and derived ratio, difference, percentage, and year-over-year fields.
- Share links are short: the map is saved on the server and the link carries its id. It includes the area of focus and the year on screen. They do not carry the camera: zoom, pan, and globe position start fresh for the recipient unless a focus frames them. View-only links hide editing controls but are an interface restriction, not encryption.
- A shared timeline is interactive by default — the dock opens on arrival and the recipient can play, scrub, set the frame rate, and toggle the value labels — or the sharer can withhold the controls and hand over one year. A view-only link always locks the data, the measure shown, its color scale, the projection, the map colors, and the layers.
- Interactive map export: one view-only HTML file holding the current map, its data, and the geography it needs, which opens anywhere without a connection on the view it was left on. Its viewer can also change the projection, layers, and measure, which a view-only link locks.
- The Terra Suite MCP server at `/mcp`, for this app and [Terra Historica](https://github.com/magnaoperacc/terra-historica). Claude and other AI assistants can make maps from the user's data or a World Bank or UN measure, with the borders of each year if asked, make history maps of any year from 0 AD to 2026, read and change maps and their data, open project files, export files, and look up country guides, the figures of a measure and historical events. The map opens beside the chat where the assistant supports MCP Apps, and a short link always comes with it. No account is needed. Setup and the tool reference are at [`/docs/mcp`](https://terracognita.magnaopera.cc/docs/mcp).
- Hosted pages: `/`, `/app`, `/about`, `/support`, and `/docs/mcp`, plus the password-protected `/admin`. The workspace links to `/support`. The hash is reserved for share links.
- Present-day geography, except that a country timeline of your own can opt in to the borders of each year from 1900. Older projects and links that used a removed workspace still open.

## Code map

| Area | Primary files |
| --- | --- |
| App orchestration and UI | `src/App.jsx`, `src/ui/` (re-exported by `src/ui.jsx`), `src/store.js`, `src/workspace.js` |
| World Bank and country guides | `src/worldBank.js`, `src/worldBankCache.js`, `src/countryInsights.js`, `src/ui/panels/AtlasPanel.jsx` |
| Every World Bank and UN measure | `src/measures/`, `src/ui/common/MeasureSearch.jsx`, `scripts/measures/`, `worker/measures.js` |
| 3D and 2D views | `src/GlobeView.jsx`, `src/globeLayers.js`, `src/pick.js`, `src/MapView.jsx` |
| Data and coloring | `src/parsers.js`, `src/choropleth.js`, `src/timeline.js`, `src/labels.js` |
| Area of focus | `src/focus.js`, plus `fitFeature` in both views |
| Theme and page kind | `src/theme.js`, the bootstrap in `index.html` |
| Brand lockup | `src/site/Brand.jsx`, `src/site/HeroGlobe.jsx`, `src/site/hero.js` |
| Sharing and export | `src/share.js`, `src/savedMap.js`, `src/exporter.js`, `src/htmlExport.js`, `src/exportedMap.js` |
| Geography | `src/geo.js`, `public/data/`, `scripts/prepare-geography.mjs` |
| Historical borders in timelines | `src/borders/`, `scripts/prepare-borders.mjs`, `data/borders/identities.json` |
| Admin and feature flags | `server/`, `src/features.js`, `src/featureFlagDefinitions.js` |
| Terra Suite MCP server and saved maps | `worker/` (history tools in `worker/historyTools.js`), `scripts/mcp-data.mjs`, `wrangler.jsonc`, `src/savedMap.js` |
| Country names and codes | `src/regionNames.js`, `buildMatcher` in `src/parsers.js` |
| Site and routing | `src/Root.jsx`, `src/router.js`, `src/site/` |
| MCP documentation | `src/site/McpDocs.jsx`, served at `/docs/mcp` |
| Brand and theme | `src/brand/`, `src/site/Brand.jsx`, `src/palette.js`, `src/favicon.js` |
| Offline build and exported-map viewer | `scripts/build-offline.mjs`, `scripts/verify-offline.mjs`, `scripts/viewer-shell.mjs` |

## Invariants

Preserve these when extending the app:

- Both views implement `captureCanvas(pixelRatio)`, `project(lng, lat)`, `size()`, `onViewChange(cb)`, and `fitFeature(feature, { animate })`. Labels, exporters, and the area of focus depend on this shared contract.
- The area of focus is one model in `src/focus.js`, not two. `dimOutsideFocus` wraps the single color function that already feeds the 2D fills, the globe's vertex colors, and the GIF frame renderer, so the treatment cannot drift between them; `focusBounds` makes one framing decision that the globe expresses as a camera altitude and the map as a zoom transform. Add nothing view-specific here.
- Focus never touches the data. The focused region keeps whatever color the choropleth, timeline, or a manual override gives it; only the regions around it are blended toward `focusDim`. Manual color precedence is unchanged.
- Persistent state must not contain globe.gl/Three.js objects. globe.gl mutates them.
- Literal renderer colors belong in `src/palette.js`; WebGL, SVG attributes, and canvas exports cannot reliably consume CSS variables. UI styles use `--cu-*` shared tokens and `--cd-*` cartographic aliases. User and choropleth colors take precedence over both.
- The globe uses merged vertex-colored geometry rather than globe.gl polygon objects. This keeps the worldwide subdivision view near six draw calls; recoloring must remain a buffer update, not a geometry rebuild.
- `src/pick.js` performs analytic sphere picking against a degree-grid index because merged regions cannot use per-object raycasting.
- Globe cap tessellation and the layer ladder are coupled. Contours are densified in longitude/latitude, adjacent regions must split shared edges identically, and midpoint refinement must stay in longitude/latitude. Changing this can create border gaps or spill land into open water. Keep `tests/globe-geometry.test.mjs` passing.
- Geographic overlays use explicit render ordering and `depthWrite: false`; the depth buffer alone cannot resolve their small altitude separation.
- The 2D map reuses fill paths for borders, delegates pointer events, and memoizes region fills. Avoid hover-driven rerenders of thousands of paths.
- `MapView.frameRenderer()` caches static geometry for timeline GIFs. GIF frames are streamed and share one palette to control memory and color flicker.
- An exported animation frame is a year the view is *not* showing — the 2D fast path deliberately never advances the live map — so its numbers must be built for that frame, never read back off the on-screen overlay. `frameLabels` and `placeLabels` in `src/labels.js` are the one implementation of both steps; the overlay measures its boxes from the DOM and the exporter from a canvas in `labelFont()`, and nothing else forks. See `tests/labels.test.mjs`.
- Web geography is lazy-loaded; the offline builder gzip/base64-embeds it. Preserve zero external runtime assets, including fonts.
- Share payloads are backward compatible and stay at `v: 1`. New fields are omitted when empty, so an older saved map decodes to the behavior it always had: missing `viewOnly` means editable, missing `focus` means no focus, missing `frameIndex` means the first year. Hash changes must also be handled after initial load.
- A view-only map is never written to storage: it has no card and no `world`. **Make an editable copy** adds it to the visitor's maps. An editable link adds a map straight away, and the address changes to that map's, so a reload does not add another.
- A saved map (`/app#m=<id>`) is written once and never changed; copying a changed map, or `update_map`, saves a new one. It is kept for at least a year after it was last opened. `decodeState` validates it on opening, as it does an exported map. For a map made by an assistant, the request is stored beside it for later edits, and never served: `read_map` works the settings out from the map. Editing single values (`set_values`, `drop_columns`) saves the new map without a request, because the old one no longer describes it.
- Anyone can call `POST /api/maps`, so `worker/maps.js` accepts only same-origin requests, limits size, rate and total (see [Limits on cost and abuse](#limits-on-cost-and-abuse)), and checks that the body unpacks to a map. `maps.js`, `budget.js` and `caller.js` are kept in step with Terra Altera's copies, except for exports, data files and cross-origin reading, which only this site has.
- Links that carried the whole map (`#d=`) were removed. The app only says that they no longer work.
- The Worker runs only for `/mcp`, `/api/maps`, `/api/maps/*` and `/api/exports/*`. Everything else must stay a static asset, which costs nothing and keeps working if the Worker's daily limit is reached.
- The MCP server builds maps with the app's own importer and coloring code. It reads small prebuilt indexes instead of geography, because parsing the full files takes over half a second of CPU per request.
- The map beside the chat is an MCP App (`worker/mapView.js`): a small page that loads `viewer-shell.html` and the geography from this site into the assistant's sandbox, and sets `__TC_EXPORT__` with a `host`. Those files and `GET /api/maps/<id>` must keep `Access-Control-Allow-Origin: *`. Its script is a function turned into text, so it can use nothing outside itself.
- The history tools hold no atlas. They call Terra Historica's Worker through the `HISTORICA` service binding (`HistoryMaps` in its `worker/index.js`), which builds and keeps those maps, while this Worker's browser makes the files for both. Terra Historica's `/mcp` hands its requests back here. A deploy fails if the Worker it binds to lacks that entrypoint, so when both change, deploy Terra Historica first.
- A setting added to the app needs a field in `worker/server.js`, a line in `applyLook` and in `specOf` (`worker/buildMap.js`), or assistants cannot set it and changing a shared map would lose it. It also needs a row in `src/site/McpDocs.jsx`; `tests/mcp.test.mjs` fails without one.
- Files for assistants are made by the app's own exporter. `worker/exports.js` opens `/app?export=1` in Cloudflare Browser Rendering and calls `window.__TC_EXPORTER__` from `src/exportService.js`. An exporter must hand its file to `deliver`, never straight to a download.
- `serverInfo.icons` must hold one inline PNG under 10 KB, and all of `serverInfo` must stay under 16,000 characters, or Claude drops it. `scripts/mcp-icon.mjs` writes it. Its artwork is `public/mcp-logo.svg`, the Terra Suite MCP's own mark, and `public/logo-256.png` is the same at 256 px, kept under 10 KB for ChatGPT's form.
- `buildMatcher(regions, ids)` needs the whole region column to place a subdivision name that two countries share. Never pass it a guess: an unmatched name is reported to the user, a wrong match is not.
- Browser storage is reached only through `storage()` in `src/exportedMap.js`. Every `file://` page shares one localStorage, so an exported map that read or wrote it directly would reach the maps of whoever opened it. An exported map never opens IndexedDB either.
- An exported map is the app's own single-file build with the map injected ahead of it. `npm run build` writes that shell to `dist/viewer-shell.html` and it must be deployed with the rest of `dist/`; the offline build embeds it. The file holds one detail level, so nothing may load geography before the embedded map has been opened.
- Panels dismiss through `useDismiss` in `src/ui/dismiss.js` and nothing else. It closes on a click that both starts and ends outside the panel — a press alone would dismiss on the first pixel of a map pan — and on Escape, answered by one panel at a time in `DISMISS_LEVEL` order. It never consults focus: color pickers and file choosers steal focus without any document-level pointer event.
- Every dropdown is `SearchSelect` in `src/ui/common/SearchSelect.jsx`, so every dropdown can be searched. `tests/search-select.test.mjs` fails if a native `<select>` comes back.
- `src/worlds/` is the whole maps feature and is the same in Terra Altera, apart from `app.js`, which holds the names and the few differences. The code says "world" throughout. Change both copies together.
  - `library.js` and `db.js` keep the maps in IndexedDB. A save names the revision it changed, so a second tab never overwrites newer work; it is offered a copy instead.
  - `session.js` saves the open map as it changes. `Workspace.jsx` decides what is on screen from the address: the list, `#new`, `#w=<id>`, `#earth` or `#m=<id>`.
  - `migrate.js` moves projects saved by earlier versions (`idg-project:*`, `idg-state`) once. The old copies stay for 30 days, and one that cannot be read is never removed.
  - `src/store.js` holds only what is open. It does no saving. Transient playback and selection changes do not schedule a save.
- A map or Explore opens with its first panel showing. A view-only link opens with no panel.
- Theme selection is applied by the inline `index.html` bootstrap before React to prevent flashing, then kept in step by `useThemeSync` in `src/theme.js`, which `Root` calls for **every** route. Putting it inside `App` left the switch in the public site header writing to the store with nothing listening, so those pages only changed theme after a reload. Reduced-motion disables auto-rotation.
- The same bootstrap stamps `data-theme` and `data-page` on `<html>`. `data-page="app"` is what pins the workspace to the viewport; without it scoped that way, a global `body { overflow: hidden }` silently clipped every public page long enough to scroll.
- `ValueLabels` reads `apiRef.current` on every placement and places synchronously inside the view-change callback. Capturing the API object leaves it projecting through a projection fitted to the previous viewport size, and deferring to `requestAnimationFrame` puts the numbers one frame behind the geography — both look like labels drifting off their countries. `MapView` also notifies its watchers when the projection changes, in an effect declared *after* the one that rebuilds the API, or the labels re-place through the projection on its way out.
- The 2D map splits the zoom transform in two: the translation is a CSS transform on the `.pan-layer` group, the scale an SVG attribute on the group inside it. A pan then moves an already-rasterized layer instead of rewriting an attribute that invalidates every path under it — measured at zero SVG attribute writes across sixty pan events at subdivision detail. Both are inline, so `rasterizeSVG` still serializes an accurate picture.
- The 2D map keeps hairlines one pixel wide by writing `stroke-width = base / k` on elements marked `data-hairline`, not with `vector-effect: non-scaling-stroke`. The CSS property makes the browser re-derive stroke geometry for the whole subtree on every transform change, and the merged border path carries about 750,000 vertices at subdivision detail — which is what made panning crawl. Dividing by the scale costs nothing during a pan, where the scale does not change. Widths are attributes, not stylesheet rules, so they survive `rasterizeSVG` serializing the live SVG for a PNG export.
- The brand lockup is the approved mark plus HTML text, not the supplied horizontal SVG. An SVG loaded through `<img>` cannot see the page's `@font-face` rules, so that file's `<text>` always rendered in a fallback face and never matched or scaled with the interface beside it.
- A region's `iso` and `admin` can be the same string (ISO_A3 and ADM0_A3 usually are). Show codes through `regionCodes()`, which deduplicates them.
- Units are stored per field in `choropleth.prefixes`, never as one value for the whole map: switching the displayed measure from GDP to Population must not carry a dollar sign onto a population count.
- `timeline.series` holds every imported measure; `label`/`years`/`values` duplicate whichever is active so that every existing reader sees the shape it always saw. `persist` strips that duplicate on the way out and `normalizeTimeline` rebuilds it on the way in — storing it doubled a fifty-year timeline from 200 KB to 400 KB against an uncompressed quota.
- Historical borders show only where `showsBorders` in `src/workspace.js` allows: any country timeline, the user's own or a preset, with the option on. The border file loads only then. A state that is one present-day country keeps that country's key, and any other gets a `past:` key, whose values are kept but ignored while the option is off. The Cliopatria credit must stay wherever the borders are drawn or exported.
- Timeline import is explicit about replacing versus adding, because guessing produced the worst case: re-importing a corrected file whose header cell was blank left the original behind under its old name, and the switcher then offered two measures for one dataset.
- World Bank and UN indicators are keyed by country, so an indicator is never on screen over subdivision geography. `setDetail` refuses the switch, choosing an indicator returns to National, and undo/redo restore National with one, because the detail level itself is not in the history. A subdivision's guide shows its country's facts under the country's name (`parentCountry` in `src/geo.js`).
- `switchableFields` in `src/timeline.js` is the single rule for whether the on-map switch appears. It is empty for a loaded timeline and for a single field, so the switch cannot invent a choice — which is how a timeline's placeholder `Value` ended up sitting next to a real column.
- The value labels are their own hit targets. A label sits at its region's visual centre, which for a coastal or crescent-shaped country falls over a neighbour or open water, so without that, pointing at a country's own number showed somebody else's data.

## Limits on cost and abuse

Saving a map and the MCP server need no account, and Cloudflare bills for use without a ceiling of its own. These limits set one.

| Limit | Value | Where |
| --- | --- | --- |
| Requests to `/api/` and `/mcp` | 100 per address per 10 seconds, on both sites together | Cloudflare dashboard, magnaopera.cc, Security rules. Refused before the Worker runs, so not billed |
| Maps saved | 20 per address per minute; 300 for each address Claude uses | `wrangler.jsonc` |
| Maps opened | 300 per address per minute | `wrangler.jsonc` |
| MCP requests | 120 per address per minute; 600 for each address Claude uses | `wrangler.jsonc` |
| CPU time | 3 seconds per request | `wrangler.jsonc` |
| Maps saved each day | 100 maps or 40 MB per address, 3,000 maps or 250 MB for everyone, with a separate allowance of that size for Claude | `worker/budget.js` |
| Everything saved | 10 GB, about $5 a month | `worker/budget.js` |
| Image, animation and HTML files each day | 20 per address, 100 or 400 MB for everyone, with a separate allowance of that size for Claude. Each may take 100 seconds and is kept for 7 days | `worker/budget.js`, `worker/exports.js` |
| One MCP request | 5 tool calls, 1 MB of CSV, 300 columns | `worker/server.js`, `worker/buildMap.js` |

- The per-minute limits are approximate and count separately in each Cloudflare location. `SaveBudget`, a Durable Object, is the one exact count. Without its `BUDGET` binding, saving is off.
- When a daily or total limit is reached, nobody can save until it frees up, but saved maps still open. The Worker logs `Save refused` with the reason. To allow more, raise the number in `worker/budget.js`.
- Visitors' addresses are kept only for the daily count and deleted the next day. An IPv6 address counts as its whole /64.
- These limits do not replace a spending limit on the Cloudflare account, which covers all Workers.
- `workers_dev` is off because the firewall rule covers only the custom domain.
- `npm run build` writes `dist/_headers` with the content security policy (`scripts/security-headers.mjs`). A new outside script, font or API has to be added there.
- `npm run build` also writes an HTML file for each public page, with its text in it, and `sitemap.xml` and `robots.txt` (`scripts/seo.mjs`). A new public page needs an entry in `src/site/pages.js` and its title and description in `src/site/seo.js`. The pages are drawn in Node, so nothing may use `window` while rendering, only in effects.
- `SaveBudget` was added by a migration. Cloudflare cannot roll back to a version from before it; revert the code and deploy again instead.

## Area of focus

`src/focus.js` holds the whole model:

- `normalizeFocus` / `resolveFocus` — a focus is either a region, `{ kind: 'region', key, detail, name }`, or a drawn area, `{ kind: 'box', west, south, east, north, name }`. `kind` is absent from anything written before drawn areas existed, and those all read back as regions. For a region focus the detail level is recorded, because country codes and subdivision codes come from different Natural Earth files; a focus set at one level is kept, not dropped, while the other is on screen, and the chip offers the way back.
- `focusMembership` — what the focus covers, as a predicate. One key for a region; for a drawn area, every region whose label point falls inside the box.
- `dimOutsideFocus` — wraps the color function both views and the GIF renderer already use, taking that predicate.
- `boxContains` / `boxBounds` / `boxRing` — a drawn area is kept as longitude/latitude, so it means the same thing on the globe as on the map, survives a projection change, and may run east across the antimeridian (`east < west` is how it says so).
- `focusBounds` — the part of a feature worth framing. It starts at the largest polygon and gathers pieces within a fifth again of the gathered box on each axis, so an archipelago frames itself and Natural Earth's French Guiana does not frame metropolitan France.
- `focusCamera` / `projectedBounds` + `fitTransform` — the same framing decision as a globe altitude and as a 2D zoom transform.
- `shouldAnimate` — flights jump instead of animating under `prefers-reduced-motion`, and in a hidden tab, where neither `requestAnimationFrame` nor globe.gl's tween loop runs. Both views also land an in-progress flight on `visibilitychange`.

Areas are drawn in whichever view is showing, and the box then applies to both. On the 2D map `screenBox` covers everything under the rectangle, through the projection's own inverse. On the globe `globeBox` uses the middles of the rectangle's sides instead: meridians converge there, and covering the whole rectangle would make a box around Europe reach Canada. Its outline is drawn live, since it follows meridians and parallels and not the rectangle. A rectangle drawn around a pole becomes a cap. Through the MCP server the same box is `focus_area`.

Setting a focus turns auto-rotation off: OrbitControls' auto-rotate overrides a camera flight while it runs, and a spinning globe carries the area straight back out of frame. Clearing the focus does not turn it back on.

The globe draws its focus outline as a single line because WebGL renders every `LineSegments` one device pixel wide regardless of `linewidth`; the two-pass casing the 2D map uses would land on identical pixels. `focusStroke` is therefore near the end of each theme's value range rather than the brand accent, so it survives being drawn over an arbitrary choropleth fill.

## Landing page

`src/site/HeroGlobe.jsx` is the turning globe beside the headline, and the way into the app. Its land comes from `npm run prepare:hero`, which dissolves the 110m Natural Earth countries to one shape, simplifies it hard and rounds it to a tenth of a degree — 39 KB, against the several megabytes the workspace loads. The landing page does not spend that on arrival (see `ExampleStage`, which loads the live example only once it is scrolled into view, or on a click when the browser asks to save data), and nothing finer would be visible at this size.

It is inline SVG rather than an image, so `--cu-*` tokens resolve against the live document and the light/dark switch repaints it with everything else. The whole sphere is one link: a circular full-bleed anchor written *before* the artwork, so plain sibling selectors light the land and the `Go to app` pill on `:hover` with no JavaScript in between, and a keyboard reaches the same treatment through `:focus-visible`. Pointing at it also eases the rotation up — read from the anchor's own `:hover` inside the animation frame rather than from delegated pointer events, and gated on `(hover: hover)` so a touch device's sticky hover does not leave the globe spinning fast. `prefers-reduced-motion` drops the rotation and leaves the link responsive.

Resting the cursor on the globe is an easter egg: it keeps spinning faster, up to half a turn a second, until the pointer leaves. Reduced motion turns it off along with the rotation.

The geometry and the rotation clock are in `src/site/hero.js` so `tests/hero.test.mjs` can measure them. Two things it holds in place: the rim is the projection's own `Sphere`, not a `geoCircle` around the origin — with the globe tilted, that circle is a bright ring cutting across the sphere's face rather than its edge — and the clock claims its start timestamp on the first frame, or every frame measures zero elapsed, falls under the frame-rate floor, and the globe never turns.

## Geography

Runtime data is in `public/data/`:

- `ne_10m_admin_0_countries_dissolved.topo.json`: country geometry dissolved from admin-1 so country and subdivision coastlines align.
- `ne_10m_admin_1_states_provinces_sharp.topo.json`: worldwide admin-1 geometry plus whole-country fallbacks.
- `ne_50m_rivers_lake_centerlines.topo.json`: rivers.
- `ne_10m_lakes_ranked.topo.json`: Natural Earth lake polygons ranked by spherical area.
- `borders/since-1900.json`: historical borders, written from a checkout of [Terra Historica](https://github.com/magnaoperacc/terra-historica) by `node scripts/prepare-borders.mjs ../terra-historica`. Its terms are in [DATA-LICENSES.md](DATA-LICENSES.md).
- `measures/`: the list of World Bank measures (`world-bank.json`), the UN measures with their figures (`un.json`, `un/`), and what was left out and why (`left-out.json`). Refresh with `node scripts/measures/united-nations.mjs FOLDER`, then `node scripts/measures/world-bank.mjs FOLDER`. Each takes up to an hour the first time and resumes from FOLDER. The app reads World Bank figures from `api.worldbank.org` when a measure is chosen, except the four in `world-bank/`.

Build-only source files live in `data/source/`. The preparation script uses shared TopoJSON arcs and a common one-millionth-degree quantization grid so borders and layers stay aligned. Recheck microstates and arc sharing when changing this grid.

Natural Earth v5 assigns Crimea and Sevastopol to Russia. `SOVEREIGNTY_FIXES` in `scripts/prepare-geography.mjs` changes the generated province attributes and country geometry to Ukraine; geography tests guard this correction.

## Brand and design system

Terra Cognita is a **Magna Opera** project, and the token system keeps that relationship in the files:

- `src/brand/magna-opera/colors.css` is the parent source of truth for color, typography, spacing, shape, layout, shadows, focus, and motion. Keep it unmodified.
- `src/brand/terra-cognita/terra-cognita.css` `@import`s the parent and its `compatibility/cu-aliases.css`, then adds the product's cartographic roles. Preserve that import rather than copying values across, so Terra Cognita inherits future Magna Opera changes.

Use `--cu-*` for shared brand decisions — color, type, spacing, radii, shadows, focus, motion — and `--cd-*` for mapping roles: `--cd-land`, `--cd-water`, `--cd-grid`, `--cd-boundary`, `--cd-selection`, `--cd-no-data`, `--cd-tooltip`, `--cd-tooltip-text`. Do not add a second theme system or a parallel set of hard-coded interface colors.

The intentional exception is `src/palette.js`. WebGL materials, SVG attributes, and canvas exports cannot read CSS variables, and all three must agree pixel for pixel, so literal renderer colors — land, water, borders, graticule, selection, and the focus roles — live there instead. User colors, choropleth output, and no-data rules take precedence over both systems.

**Fonts.** Geist (400/500/600/700) for interface and display text, IBM Plex Mono (400) for coordinates, legends, numbers, and codes. Both are self-hosted from the `@fontsource` packages imported in `src/main.jsx`; there is no Google Fonts or other third-party request. `npm run build:offline` inlines the woff2 files as data URIs, and `npm run verify:offline` fails the build if it cannot find them.

**Theme.** `data-theme="light"` / `"dark"` on `<html>`, applied by the inline bootstrap in `index.html` before React runs so there is no flash of the wrong theme. With no explicit choice the attribute is absent and the OS preference decides. The choice is one for the whole app, in `idg-theme`.

**Logo and favicon.** The Coordinate Globe mark lives in `src/assets/` as light and dark pairs. `src/site/Brand.jsx` puts both variants in the DOM and swaps them in CSS, not JavaScript, for the same no-flash reason; `ResponsiveBrand` collapses the horizontal lockup — which carries the MAGNA OPERA endorsement — to the standalone mark before it crowds the map controls. `src/favicon.js` redraws the same artwork with literal colors for the resolved theme and rasterizes it, because SVG favicons do not follow an in-app theme choice and some browsers ignore them. `public/` holds the static `.ico`/`.png` fallbacks, which the offline builder inlines.

## Tests

`npm test` runs every `tests/*.test.mjs` suite: searchable dropdowns, World Bank data, the World Bank and UN measures, projects from the removed History workspace, country insights, region names, the MCP server through a real client, its settings, exports, history tools and embedded maps, the admin server, feature flags, pixel maps, choropleths, timelines, historical borders, labels, focus, the landing globe, geography, globe geometry, CSV parsing, undo and redo, saved maps and the move from older projects, share validation, view-only locks, interactive HTML export, and region picking. The geometry suite checks area, world coverage, shared-edge subdivision, layer placement, border alignment, lakes, and open-water spill. Run the complete command set above after changes affecting data, rendering, export, branding, or offline packaging.

`npm run test:browser` checks saving, moving, sharing and exporting maps in Chromium. It needs Playwright, which is not a dependency, so CI does not run it.

## Terra Suite MCP

Called the Terra Cognita MCP until December 30, 2026. The hosted endpoint is `https://terracognita.magnaopera.cc/mcp`. It uses Streamable HTTP, needs no authentication, and exposes `find_regions`, `list_indicators`, `read_measure`, `create_map`, `update_map`, `read_map`, `export_map`, `country_guide`, `find_historical_states`, `find_historical_events`, `create_history_map`, and `update_history_map`. Full setup steps, tool parameters, limits, and licenses are on the [MCP documentation page](https://terracognita.magnaopera.cc/docs/mcp). The Support page keeps a short ChatGPT quick start that links there.

To run the server locally, `npm run build`, then `npx wrangler dev`, and connect a client to the Wrangler URL with `/mcp` added. The history tools also need Terra Historica running: build it, then run `npx wrangler dev --port 8788 --inspector-port 9331` in its folder, and add `--var HISTORICA_ORIGIN:http://localhost:8788` to the command here so links open the local copy.

## Password-protected admin portal

The `/admin` portal provides server-managed feature flags and staged content releases. See [Admin setup and API](docs/ADMIN.md) for `.env` setup, HTTPS deployment, storage, and backend helpers. Run `npm run test:admin` for the focused integration suite.

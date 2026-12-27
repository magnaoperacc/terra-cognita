# Interactive HTML export

Approved by Calvin on 2026-12-27 (view-only option).

**Intent.** One downloadable `.html` file that carries the current map — its data and its coloring — and that anyone can open, share, and change views in, with no server and no network.

**Kept:** data, manual and computed colors, legend, labels, points, focus, title details, timeline and every loaded series, 2D/3D, all projections, zoom, search, layers, theme, tooltips and region details, the exact camera, and the image/CSV/JSON downloads.

**Left out:** editing and importing, other projects and the other workspace tab, and the detail level (national or subnational) that is not on screen.

**Must not:** read or write any browser storage. Browsers give every `file://` page the same storage, so an exported map would otherwise reach the viewer's own projects.

## Approaches

1. **Reuse the app in a locked mode (chosen).** The single-file build is the shell; an export injects the map and only the geography it needs. Looks and behaves like the app because it is the app. 6–7.5 MB.
2. A separate small viewer. Lighter, but drops features and drifts from the app.
3. Embed the whole offline app (9.9 MB). Bigger, and carries geography the map never shows.

## How it fits together

| File | Role |
| --- | --- |
| `src/exportedMap.js` | Reads `window.__TC_EXPORT__`; the storage gate every reader goes through |
| `src/htmlExport.js` | Picks the assets, compresses them, writes the file |
| `scripts/viewer-shell.mjs` | Builds the shell; served in dev, written to `dist/viewer-shell.html`, embedded in the offline build |
| `src/App.jsx` | Opens the embedded map before loading geography, then restores the camera |
| `src/MapView.jsx`, `src/GlobeView.jsx` | `getView()` / `setView()`, independent of window size |

## Risks to test

- A file renamed `index.html` (the source index redirects under that name).
- A subnational map: the national geography is not in the file and must never be requested.
- Titles containing markup; data containing `</script>`.
- Undo in the file must not empty the map.
- Exporting from the offline build as well as the hosted one.
- Opening in a window of a different shape from the one it was exported from.

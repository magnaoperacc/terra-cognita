import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { analyzeFields, analyzeFrameFields, buildColorModel } from '../choropleth.js';
import { normalizeDataset } from '../datasets.js';
import { loadRegions } from '../geo.js';
import { getMapPalette } from '../palette.js';
import { normalizeTimeline } from '../store.js';
import { hasTimeline, normalizeDerived, timelineFrame } from '../timeline.js';

// The small picture on a card, drawn from the saved document alone. The worlds
// screen draws any that are missing or out of date, one at a time.

const WIDTH = 360, HEIGHT = 184;

/** An imported world is drawn straight from its grid, without building borders. */
function drawGrid(ctx, world, color) {
  const { width, height, labelsRLE, polities } = world;
  const colors = new Map(polities.map((polity) => {
    ctx.fillStyle = '#000'; ctx.fillStyle = color(polity.key) || polity.color; ctx.fillRect(0, 0, 1, 1);
    return [polity.id, ctx.getImageData(0, 0, 1, 1).data];
  }));
  ctx.clearRect(0, 0, 1, 1);
  const projection = geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: 'Sphere' });
  const ends = [], labels = [];
  let cell = 0;
  for (let i = 0; i + 1 < labelsRLE.length; i += 2) { cell += labelsRLE[i + 1]; ends.push(cell); labels.push(labelsRLE[i]); }
  const labelAt = (index) => {
    let low = 0, high = ends.length - 1;
    while (low < high) { const mid = (low + high) >> 1; if (ends[mid] > index) high = mid; else low = mid + 1; }
    return labels[low];
  };
  const image = ctx.getImageData(0, 0, WIDTH, HEIGHT);
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const at = projection.invert([x + 0.5, y + 0.5]);
    if (!at || Math.abs(at[0]) > 180 || Math.abs(at[1]) > 90) continue;
    const col = Math.min(width - 1, Math.floor((at[0] + 180) / 360 * width)), row = Math.min(height - 1, Math.floor((90 - at[1]) / 180 * height));
    const rgba = colors.get(labelAt(row * width + col));
    if (rgba) image.data.set(rgba, (y * WIDTH + x) * 4);
  }
  ctx.putImageData(image, 0, 0);
}

export async function renderPreview(doc) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // Mid-tone land reads on a light card and a dark one; the sea is the card itself.
  const palette = { ...getMapPalette('light', { water: null, land: null, border: null, ...doc.mapColors }), noData: '#a9aca6' };
  if (!doc.mapColors?.land) palette.land = '#a9aca6';
  const timeline = normalizeTimeline(doc.timeline), derived = normalizeDerived(doc.derived), data = doc.data || {};
  const frame = timelineFrame(data, timeline, Math.max(0, Math.min(timeline.years.length - 1, Number(doc.frameIndex) || 0)), derived);
  const fields = !derived.length && hasTimeline(timeline) ? analyzeFrameFields(frame, timeline.label, analyzeFields(data)) : analyzeFields(frame);
  const { color } = buildColorModel(frame, doc.choropleth || {}, palette, fields);
  if (doc.alteraWorld) drawGrid(ctx, doc.alteraWorld, color);
  else {
    const regions = await loadRegions(normalizeDataset(doc.detail));
    const path = geoPath(geoNaturalEarth1().fitSize([WIDTH, HEIGHT], { type: 'Sphere' }), ctx);
    const byColor = new Map();
    for (const region of regions) { const fill = color(region.key); byColor.set(fill, [...(byColor.get(fill) || []), region.feature]); }
    for (const [fill, features] of byColor) {
      ctx.fillStyle = fill; ctx.beginPath(); features.forEach((feature) => path(feature)); ctx.fill();
    }
  }
  return canvas.toDataURL('image/png');
}

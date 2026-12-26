import { hasTimeline } from '../../timeline.js';
import { EXPORT_FORMATS } from '../../exporter.js';





// --- share & export ----------------------------------------------------------

export const META_FIELDS = [
  ['title', 'Title', 'Your map title'],
  ['description', 'Description', 'What a reader should know before looking.'],
  ['source', 'Source', 'Your dataset’s source'],
  ['date', 'Date', 'YYYY-MM-DD'],
  ['author', 'Author', 'Your name']
];

export function SharePanel({
  onCopyLink, onExport, onCancelExport, onOpenData, onExportJSON, onExportCSV, exporting, progress, options, setOptions,
  urlExportEnabled = true, timeline, view, readOnly, shareOptions, setShareOptions, meta, setMeta, credits = []
}) {
  const timed = hasTimeline(timeline);
  const update = (patch) => setOptions({ ...options, ...patch });
  const format = EXPORT_FORMATS.find((f) => f.id === options.format) || EXPORT_FORMATS[0];
  const gif = ['gif', 'webm'].includes(options.format);
  return (
    <>
      {!!credits.length && <div className="panel-section"><h3>Data attribution</h3><p className="dim small">World Bank provider credits, observation year, vintage and terms are included in image exports and data files.</p><details><summary>Inspect included sources</summary>{credits.map(credit => <p className="small" key={credit.source_url}>{credit.attribution} · {credit.license}</p>)}</details></div>}
      {urlExportEnabled && <div className="panel-section">
        <h3>Link</h3>
        <button className="btn primary wide" onClick={onCopyLink}>
          {shareOptions?.viewOnly ? '🔗 Copy view-only link' : '🔗 Copy shareable link'}
        </button>
        <div className="dim small">The data, colors, and view travel inside the URL. Open it anywhere to restore this map.</div>
        {!readOnly && (
          <label className="check">
            <input type="checkbox" checked={!!shareOptions?.viewOnly}
              onChange={(e) => setShareOptions({ ...shareOptions, viewOnly: e.target.checked })} />
            View only — the recipient can explore but not edit
          </label>
        )}
        {!readOnly && !timed && (
          <div className="dim small">The area of focus and the current view travel with the link.</div>
        )}
        {!readOnly && timed && (
          <>
            <label className="check" title="Give the recipient the playback controls, not just the year you are on">
              <input type="checkbox" checked={shareOptions?.interactiveTimeline !== false}
                onChange={(e) => setShareOptions({ ...shareOptions, interactiveTimeline: e.target.checked })} />
              Interactive timeline
            </label>
            <div className="dim small">
              {shareOptions?.interactiveTimeline !== false
                ? 'The dock opens on arrival and the recipient can play, scrub, set the speed, and turn the numbers on. The link opens on the year you are looking at now.'
                : 'The link opens on the year you are looking at now and stays there. The data still travels with it; only the controls are withheld.'}
            </div>
          </>
        )}
        {!readOnly && shareOptions?.viewOnly && (
          <div className="share-meta">
            <div className="dim small">
              Optional. Shown in the banner at the top of the shared view.
            </div>
            {META_FIELDS.map(([key, label, placeholder]) => (
              <label className="control-label" key={key}>{label}
                <input
                  value={meta?.[key] || ''}
                  placeholder={placeholder}
                  onChange={(e) => setMeta({ ...(meta || {}), [key]: e.target.value })}
                />
              </label>
            ))}
            <p className="callout small">
              View-only is a restriction in this interface, not encryption. The data still
              travels inside the link, so anyone determined to read it can. Do not use it for
              anything confidential.
            </p>
          </div>
        )}
      </div>}

      <div className="panel-section export-subsection">
        <h3>Export</h3>
        <div className="dim small">
          An image of the view as it is framed right now, or the dataset itself as a file.
        </div>

        <h4>Image</h4>
        <div className="btn-group wide">
          {EXPORT_FORMATS.map((f) => (
            <button key={f.id} className={`btn ${options.format === f.id ? 'active' : ''}`}
              onClick={() => update({ format: f.id })} title={f.hint}>{f.label}</button>
          ))}
        </div>
        <div className="dim small">{format.hint}</div>

        <label className="check">
          <input type="checkbox" checked={options.legend}
            onChange={(e) => update({ legend: e.target.checked })} />
          Include the color scale and legend
        </label>
        <label className="check">
          <input type="checkbox" checked={options.caption} disabled={!timed}
            onChange={(e) => update({ caption: e.target.checked })} />
          Stamp the year {timed ? '' : '(needs a timeline)'}
        </label>

        {!gif && (
          <label className="control-label">Resolution
            <select value={options.scale} onChange={(e) => update({ scale: +e.target.value })}>
              <option value={1}>Screen</option>
              <option value={2}>2× — print</option>
              <option value={3}>3× — poster</option>
            </select>
          </label>
        )}
        {gif && (timed ? <div className="gif-options">
          <div className="dim small">
            {timeline.years.length} frames, {timeline.years[0]}–{timeline.years[timeline.years.length - 1]}. Width is capped for file size.
          </div>
          <label className="control-label">
            Seconds per frame
            <input
              type="number" min={0.05} max={60} step={0.05}
              value={options.gifSeconds ?? timeline.secondsPerFrame}
              onChange={(e) => {
                const n = Number(e.target.value);
                update({ gifSeconds: Number.isFinite(n) && n > 0 ? Math.min(60, n) : null });
              }}
            />
          </label>
          {options.gifSeconds != null && options.gifSeconds !== timeline.secondsPerFrame && (
            <button className="link-btn" onClick={() => update({ gifSeconds: null })}>
              Use the timeline&rsquo;s {timeline.secondsPerFrame}s
            </button>
          )}
          {view === 'globe' ? (
            <>
              <label className="control-label">
                Globe rotation
                <input
                  type="range" min={0} max={12} step={0.5}
                  value={options.gifSpin || 0}
                  aria-valuetext={`${options.gifSpin || 0} degrees per frame`}
                  onChange={(e) => update({ gifSpin: Number(e.target.value) })}
                />
              </label>
              <div className="dim small">
                {options.gifSpin
                  ? `${options.gifSpin}° of longitude per frame — ${Math.round(360 / options.gifSpin)} frames for a full turn.`
                  : 'Still camera. Turn this up to spin the globe as the years advance.'}
              </div>
            </>
          ) : (
            <div className="dim small">Rotation is a 3D setting; switch to the globe to spin the export.</div>
          )}
        </div> : (
          <div className="dim small">Import a timeline CSV first — a GIF animates one frame per year.</div>
        ))}

        <label className="check"><input type="checkbox" checked={!!options.includeMeta}
          onChange={(event) => update({ includeMeta: event.target.checked })} />Include title and source</label>
        {options.includeMeta && !readOnly && !shareOptions?.viewOnly && <div className="share-meta">
          <label className="control-label">Title<input value={meta?.title || ''} onChange={(event) => setMeta({ ...(meta || {}), title: event.target.value })} /></label>
          <label className="control-label">Source<input value={meta?.source || ''} onChange={(event) => setMeta({ ...(meta || {}), source: event.target.value })} /></label>
        </div>}
        <label className="check" title="Leave the focused area's outline and dimming out of the image">
          <input type="checkbox" checked={options.highlight !== false}
            onChange={(e) => update({ highlight: e.target.checked })} />
          Highlight the area of focus
        </label>

        {exporting ? (
          <div className="export-progress">
            <div className="dim small" aria-live="polite">
              {exporting}
              {progress ? ` ${progress.done} of ${progress.total} frames` : ''}
            </div>
            {progress && (
              <progress value={progress.done} max={progress.total}>
                {Math.round((progress.done / progress.total) * 100)}%
              </progress>
            )}
            <button className="btn wide" onClick={onCancelExport}>Cancel export</button>
          </div>
        ) : (
          <button className="btn primary wide" disabled={gif && !timed} onClick={onExport}>
            Export {format.label}
          </button>
        )}
        <div className="dim small">Standard image exports carry the Terra Cognita mark in the top-right corner.</div>

        <h4>Data files</h4>
        <button className="btn wide" onClick={onExportJSON}>Download JSON project</button>
        <button className="btn wide" onClick={onExportCSV}>{timed ? 'Download observation CSV' : 'Download CSV values'}</button>
        {!readOnly && <button className="btn wide" onClick={onOpenData}>Open Create…</button>}
        <div className="dim small">
          JSON preserves the editable project and its sources. Timeline CSV lists observations,
          units and provenance for analysis; use JSON to restore a complete timeline project.
        </div>

        <div className="dim small">Exporting the {view === 'globe' ? '3D globe' : '2D map'} exactly as it is framed right now.</div>
      </div>
    </>
  );
}

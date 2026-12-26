import { ColorPicker } from '../common/ColorPicker.jsx';
import { DerivedFields } from './DerivedFields.jsx';


import { DEFAULT_CUSTOM_COLORS, RAMPS, formatFull, formatNumber, prefixFor, resolveRamp, withPrefix } from '../../choropleth.js';
import { schemeTableau10 } from 'd3-scale-chromatic';
import { useStore, commit, getState } from '../../store.js';







// --- choropleth controls + legend ---------------------------------------------

export function ChoroplethPanel({ fields }) {
  const choropleth = useStore((s) => s.choropleth);
  const meta = fields.find((f) => f.field === choropleth.field);
  const update = (patch) => commit({ choropleth: { ...getState().choropleth, ...patch } });
  const custom = { ...DEFAULT_CUSTOM_COLORS, ...(choropleth.customColors || {}) };
  const updateCustom = (patch) => update({ customColors: { ...custom, ...patch } });
  const isCustom = !!RAMPS[choropleth.ramp]?.custom;
  const chooseField = (field) => {
    const f = fields.find((x) => x.field === field);
    update({
      field, kind: f?.kind || null,
      ramp: f?.kind === 'categorical' ? 'categories' : 'blues',
      min: null, max: null, midpoint: null, categoryColors: {}
    });
  };
  return (
    <>
      <DerivedFields fields={fields} />
      {!fields.length ? (
        <div className="empty-state">Add fields to regions or import a CSV. Numeric and repeated categorical fields appear here automatically.</div>
      ) : <>
        <label className="control-label">Field
          <select value={choropleth.field} onChange={(e) => chooseField(e.target.value)}>
            {fields.map((f) => (
              <option key={f.field} value={f.field}>
                {f.kind === 'numeric'
                  ? `${f.field} · ${formatNumber(f.min)} – ${formatNumber(f.max)}`
                  : `${f.field} · ${f.categories.length} categories`}
              </option>
            ))}
          </select>
        </label>
        {meta?.kind === 'numeric' && <>
          <div className="extremes" aria-label={`${meta.field} extremes across the imported data`}>
            <div><span className="dim">Lowest{meta.allYears ? ' · all years' : ''}</span><strong title={formatFull(meta.min)}>{withPrefix(formatNumber(meta.min), prefixFor(choropleth, meta.field))}</strong></div>
            <div><span className="dim">Highest{meta.allYears ? ' · all years' : ''}</span><strong title={formatFull(meta.max)}>{withPrefix(formatNumber(meta.max), prefixFor(choropleth, meta.field))}</strong></div>
            <div><span className="dim">Regions{meta.allYears ? ' · this year' : ''}</span><strong>{meta.coverage}</strong></div>
          </div>
          {/* Display only. The stored value keeps parsing, sorting and colouring
              as the plain number it is. */}
          <label className="control-label prefix-field">Unit shown before {meta.field}
            <input
              value={prefixFor(choropleth, meta.field)}
              placeholder="$, €, £…"
              maxLength={8}
              onChange={(e) => update({ prefixes: { ...(choropleth.prefixes || {}), [meta.field]: e.target.value } })}
            />
          </label>
          <label className="control-label">Ramp
            <select value={RAMPS[choropleth.ramp]?.kind !== 'categorical' && RAMPS[choropleth.ramp] ? choropleth.ramp : 'blues'} onChange={(e) => update({ ramp: e.target.value })}>
              {Object.entries(RAMPS).filter(([, r]) => r.kind !== 'categorical').map(([key, r]) => <option key={key} value={key}>{r.label}</option>)}
            </select>
          </label>
          {isCustom && (
            <div className="custom-ramp">
              <div className="dim small">Colors are stretched across the field&rsquo;s own extremes.</div>
              <div className="custom-ramp-stops">
                <label><span className="dim" title={formatFull(meta.min)}>Low · {formatNumber(meta.min)}</span>
                  <ColorPicker label="Low ramp" value={custom.low}
                    onChange={(e) => updateCustom({ low: e.currentTarget.value })} /></label>
                {custom.mid && (
                  <label><span className="dim">Middle</span>
                    <ColorPicker label="Mid ramp" value={custom.mid}
                      onChange={(e) => updateCustom({ mid: e.currentTarget.value })} /></label>
                )}
                <label><span className="dim" title={formatFull(meta.max)}>High · {formatNumber(meta.max)}</span>
                  <ColorPicker label="High ramp" value={custom.high}
                    onChange={(e) => updateCustom({ high: e.currentTarget.value })} /></label>
              </div>
              <label className="check">
                <input type="checkbox" checked={!!custom.mid}
                  onChange={(e) => updateCustom({ mid: e.target.checked ? '#f2f2f2' : '' })} />
                Add a middle color
              </label>
              <RampPreview choropleth={{ ...choropleth, customColors: custom }} />
            </div>
          )}
          <label className="control-label">Scale
            <select value={choropleth.scale} onChange={(e) => update({ scale: e.target.value })}>
              <option value="linear">Linear</option><option value="quantile">Quantile</option><option value="log">Log</option>
            </select>
          </label>
          <div className="control-grid">
            <label className="control-label">Min clamp<input type="number" placeholder={formatFull(meta.min)} value={choropleth.min ?? ''} onChange={(e) => update({ min: e.target.value === '' ? null : +e.target.value })} /></label>
            <label className="control-label">Max clamp<input type="number" placeholder={formatFull(meta.max)} value={choropleth.max ?? ''} onChange={(e) => update({ max: e.target.value === '' ? null : +e.target.value })} /></label>
          </div>
          {(choropleth.min != null || choropleth.max != null) && (
            <button className="btn subtle" onClick={() => update({ min: null, max: null })}>Use the data extremes</button>
          )}
          {resolveRamp(choropleth).kind === 'diverging' && (
            <label className="control-label">Midpoint<input type="number" placeholder="Auto" value={choropleth.midpoint ?? ''} onChange={(e) => update({ midpoint: e.target.value === '' ? null : +e.target.value })} /></label>
          )}
          <label className="check"><input type="checkbox" checked={!!choropleth.reverse} onChange={(e) => update({ reverse: e.target.checked })} />Reverse ramp</label>
          {choropleth.scale === 'log' && meta.min <= 0 && <div className="warning">Log scale treats zero and negative values as no data.</div>}
        </>}
        {meta?.kind === 'categorical' && (
          <div className="category-list">
            {meta.categories.map((category, index) => (
              <label key={category}><span title={category}>{category}</span><ColorPicker label={String(category)}
                value={choropleth.categoryColors?.[category] || schemeTableau10[index % schemeTableau10.length]}
                onChange={(e) => update({ categoryColors: { ...(choropleth.categoryColors || {}), [category]: e.target.value } })} /></label>
            ))}
          </div>
        )}
      </>}
    </>
  );
}

export function RampPreview({ choropleth }) {
  const { fn } = resolveRamp(choropleth);
  const stops = Array.from({ length: 9 }, (_, i) => fn(choropleth.reverse ? 1 - i / 8 : i / 8));
  return <div className="legend-gradient" style={{ background: `linear-gradient(90deg, ${stops.join(',')})` }} />;
}

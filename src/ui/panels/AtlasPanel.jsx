import { useEffect, useMemo, useRef, useState } from 'react';
import { commit, getState, normalizeTimeline, set, setDetail, useStore } from '../../store.js';
import { atlasDocument, comparisonInfo } from '../../worldBank.js';
import { loadWorldBank, refreshWorldBank } from '../../worldBankCache.js';
import { FEATURED, PROVIDERS, isBundled } from '../../measures/featured.js';
import { loadMeasure, loadSplits } from '../../measures/load.js';
import { measureParts } from '../../measures/names.js';
import { openingYear, yearAt } from '../../timeline.js';
import { formatNumber } from '../../choropleth.js';
import { CalculationSelect } from '../common/CalculationSelect.jsx';
import { MeasureSearch } from '../common/MeasureSearch.jsx';
import { SearchSelect } from '../common/SearchSelect.jsx';
import { RegionPanel } from '../common/RegionPanel.jsx';
import { isStandalone } from '../../exportedMap.js';
import { download } from '../common/download.jsx';
import { CountryScatter, TrendChart } from './AtlasCharts.jsx';

/** Puts one or two loaded measures on the map. */
function showMeasures(options, loaded) {
  const state = getState();
  if (state.viewOnly || state.destination !== 'explore') return;
  const previousYear = yearAt(state.timeline, state.frameIndex);
  const doc = atlasDocument({ indicators: Object.fromEntries(loaded.map(one => [one.source.code, one.source])) }, options, state.timeline, source => loaded.find(one => one.source.code === source.code));
  const kept = doc.timeline.years.indexOf(previousYear);
  // Moving between measures keeps the year. The first one opens where most countries have a figure.
  const index = kept < 0 ? doc.timeline.years.indexOf(openingYear(doc.timeline)) : kept;
  // Coming from subdivisions, whatever was selected there is not on this map.
  if (state.detail !== 'countries') setDetail('countries');
  commit({ ...doc, timeline: normalizeTimeline(doc.timeline), choropleth: { ...state.choropleth, ...doc.choropleth } });
  set({ frameIndex: Math.max(0, index), playing: false, onboarded: true, ...(options.mode === 'maps' ? { view: 'map' } : {}) });
}

export function AtlasPanel({ readOnly, onNotice, onClear }) {
  const state = useStore();
  const [snapshot, setSnapshot] = useState(null), [error, setError] = useState('');
  const [loading, setLoading] = useState(false), [searching, setSearching] = useState(false), [comparing, setComparing] = useState(false);
  const [splits, setSplits] = useState([]);
  const [busy, setBusy] = useState(false), [aggregate, setAggregate] = useState('WLD');
  const request = useRef(0);
  const atlas = state.atlas || { a: '', b: '', mode: 'single', op: 'ratio' };
  const storedA = useMemo(() => Object.entries(state.sources.series || {}).find(([, source]) => source?.code === atlas.a), [state.sources.series, atlas.a]);
  const storedB = useMemo(() => Object.entries(state.sources.series || {}).find(([, source]) => source?.code === atlas.b), [state.sources.series, atlas.b]);
  const a = storedA?.[1], b = storedB?.[1];
  const bundled = !!atlas.a && isBundled(atlas.a);
  // About 9 MB, and only the bundled four have group totals and a match report to show from it.
  useEffect(() => {
    if (!bundled) return undefined;
    let live = true;
    loadWorldBank().then(data => { if (live) setSnapshot(data); }).catch(failure => { if (live) setError(failure.message); });
    return () => { live = false; };
  }, [bundled]);
  useEffect(() => {
    let live = true;
    setSplits([]);
    if (atlas.a && !readOnly) loadSplits(atlas.a).then(found => { if (live) setSplits(found); }).catch(() => { /* The map works without the menu. */ });
    return () => { live = false; };
  }, [atlas.a, readOnly]);
  // A slow answer must not replace a measure picked after it, or land on another map.
  useEffect(() => () => { request.current++; }, []);
  const change = async patch => {
    const options = { ...atlas, ...patch }, mine = ++request.current;
    setLoading(true); setError('');
    try {
      const loaded = await Promise.all([options.a, options.b].filter(Boolean).map(loadMeasure));
      if (mine !== request.current) return;
      showMeasures(options, loaded);
      setSearching(false); setComparing(false);
    } catch (failure) { if (mine === request.current) setError(failure.message); }
    finally { if (mine === request.current) setLoading(false); }
  };
  const choose = id => change({ a: id, b: '', mode: 'single', op: 'ratio' });
  const clear = () => { request.current++; setLoading(false); setError(''); onClear(); };
  const year = yearAt(state.timeline, state.frameIndex) || a?.latestYear;
  const first = useMemo(() => storedA && { label: storedA[0], ...state.timeline.series[storedA[0]], source: storedA[1] }, [state.timeline, storedA]);
  const second = useMemo(() => storedB && { label: storedB[0], ...state.timeline.series[storedB[0]], source: storedB[1] }, [state.timeline, storedB]);
  const coverage = first ? Object.values(first.values || {}).filter(values => values[year] != null).length : 0;
  const chosen = atlas.a && measureParts(atlas.a).base;
  const whole = bundled && snapshot && a?.retrievedAt === snapshot.retrievedAt ? snapshot.indicators[atlas.a] : null;
  const aggregateRow = whole?.observations.find(row => row.aggregate && row.country === aggregate && row.year === year);
  return <>
    {readOnly && <p className="callout">This shared map carries its own data. Make an editable copy to choose another indicator.</p>}
    {Object.entries(PROVIDERS).filter(([provider]) => provider === 'wb' || !isStandalone).map(([provider, name]) => <div key={provider}>
      <h4 className="measure-provider">{name}</h4>
      <div className="indicator-catalog" aria-label={`${name} measures`}>{FEATURED.filter(item => item.provider === provider).map(item => <button key={item.id} className={`indicator-card ${chosen === item.id ? 'active' : ''}`} disabled={readOnly} aria-pressed={chosen === item.id} onClick={() => choose(item.id)}>
        <strong>{item.title}</strong><span>{item.unit}</span>
      </button>)}</div>
    </div>)}
    {!readOnly && !isStandalone && <button className="btn wide" aria-expanded={searching} onClick={() => setSearching(open => !open)}>{searching ? 'Close search' : 'Search all measures'}</button>}
    {searching && <MeasureSearch label="Search World Bank and UN measures" chosen={chosen} onChoose={choose} disabled={loading} />}
    {error && <div className="callout" role="alert">{error}</div>}
    {loading && <p role="status">Loading figures…</p>}
    {!readOnly && state.atlas && <button className="btn wide" onClick={clear}>Clear indicator map</button>}
    {a && <>
      <section className="panel-section"><h3>About this indicator</h3><p><strong>{a.title || a.name}</strong></p><p className="atlas-code">{a.code}</p>
        {splits.length > 1 && <SearchSelect label="Show" value={atlas.a} onChange={id => change({ a: id })} options={splits} />}
        <div className="atlas-stats"><span><strong>{coverage}</strong> mapped observations · {year || 'choose a year'}</span><span><strong>{a.latestYear}</strong> latest available year</span></div>
        <p className="dim small">Unit: {a.unit || 'not stated by the source'}. Gaps are missing observations, never estimates.</p>
        {!readOnly && <SearchSelect label="Map scale" value={state.choropleth.scale} onChange={scale => commit({ choropleth: { ...state.choropleth, scale } })}
          options={[{ value: 'linear', label: 'Linear' }, { value: 'log', label: 'Logarithmic · positive values' }, { value: 'quantile', label: 'Quantiles' }]} />}
        <details><summary>Definition, source & rights</summary>{a.definition && <p>{a.definition}</p>}<p><strong>Providers:</strong> {a.sourceOrganization}</p><p>{a.source}</p><p>Retrieved {a.retrievedAt.slice(0, 10)}{a.lastUpdated ? ` · last updated by the source ${a.lastUpdated}` : ''}</p><p><a href={a.url} target="_blank" rel="noreferrer">Source</a> · <a href={a.termsUrl} target="_blank" rel="noreferrer">{a.license}</a>{a.apiUrl && <> · <a href={a.apiUrl} target="_blank" rel="noreferrer">API observations</a></>}</p>{a.licenseCaveat && <p>{a.licenseCaveat}</p>}<p className="callout">Figures are for present-day countries, as the source counts them. They make no claim about borders or historical ownership.</p></details>
      </section>
      {!readOnly && <section className="panel-section"><h3>Compare indicators</h3>
        {b ? <p><strong>{b.title || b.name}</strong> <span className="dim small">{b.code}</span></p> : <p className="dim small">Put a second measure beside this one, from either source.</p>}
        <div className="inline-actions"><button className="btn" aria-expanded={comparing} onClick={() => setComparing(open => !open)}>{comparing ? 'Cancel' : b ? 'Change second measure' : 'Choose a second measure'}</button>
          {b && <button className="btn" onClick={() => change({ b: '', mode: 'single' })}>Remove</button>}</div>
        {comparing && (isStandalone
          ? <SearchSelect label="Indicator B" value={atlas.b} onChange={id => change({ b: id, mode: 'chart' })} options={FEATURED.filter(item => item.provider === 'wb' && item.id !== atlas.a).map(item => ({ value: item.id, label: `${item.title} (${item.unit})` }))} />
          : <MeasureSearch label="Search for the second measure" chosen={atlas.b} onChoose={id => (id === atlas.a ? setError('Choose a different measure to compare with.') : change({ b: id, mode: 'chart' }))} disabled={loading} />)}
        {b && <><SearchSelect label="Comparison view" value={atlas.mode} onChange={mode => change({ mode })}
          options={[{ value: 'single', label: 'Indicator A map' }, { value: 'chart', label: 'Country A/B chart' }, { value: 'maps', label: 'Synchronized map A / map B' }, { value: 'calculate', label: 'Calculated map' }]} />
          {atlas.mode === 'calculate' && <CalculationSelect value={atlas.op} onChange={op => change({ op })} disabled={op => !!comparisonInfo(a, b, op).error} />}
          {atlas.mode === 'calculate' && a.dimension !== b.dimension && <p className="dim small">Different units: subtraction and percentages are unavailable. Ratio units: {comparisonInfo(a, b).unit}.</p>}
          <p className="dim small">Compares only the countries and years that both indicators cover.</p>
          {atlas.mode === 'maps' && <p className="callout">The maps move together. The 3D globe shows indicator A only.</p>}
        </>}
      </section>}
      {atlas.mode === 'chart' && first && second && <CountryScatter a={first} b={second} year={year} selected={state.selection} onSelect={selection => set({ selection, playing: false })} />}
      {whole && <details className="panel-section"><summary>Aggregates · separate from the map</summary><SearchSelect label="World Bank group" value={aggregate} onChange={setAggregate}
        options={snapshot.countries.filter(country => country.region.id === 'NA' && whole.observations.some(row => row.country === country.id)).map(country => ({ value: country.id, label: country.name }))} /><p>{year}: {aggregateRow?.value == null ? '— No observation' : `${formatNumber(aggregateRow.value)} ${a.unit}`}</p><p className="dim small">Aggregate rows are not countries and do not color the map.</p></details>}
      {whole && <details className="panel-section"><summary>Ingestion & identity report</summary><p>{whole.report.total.toLocaleString()} rows · {whole.report.nulls.toLocaleString()} null values · {whole.report.aggregateRows.toLocaleString()} aggregate rows excluded from mapping.</p><p>{snapshot.crosswalk.entries.length} explicit country matches. {snapshot.crosswalk.unmatched.map(row => row.worldBankId).join(', ') || 'No unmatched identifiers'}.</p><ul>{snapshot.crosswalk.unmatched.map(row => <li key={row.worldBankId}>{row.name} ({row.worldBankId}): {row.reason}</li>)}</ul><p>{whole.report.revisionBaseline ? `${whole.report.revisions.length} revised observations since ${whole.report.revisionBaseline}.` : 'Initial snapshot; no earlier vintage is available for revision comparison.'}</p>
          <button className="btn" onClick={() => download('world-bank-ingestion-report.json', JSON.stringify({ retrievedAt: snapshot.retrievedAt, crosswalk: snapshot.crosswalk, indicators: Object.fromEntries(Object.entries(snapshot.indicators).map(([code, indicator]) => [code, indicator.report])) }, null, 2), 'application/json')}>Download full report and crosswalk</button>
        </details>}
      {whole && <details className="panel-section"><summary>Data version · {snapshot.retrievedAt.slice(0, 10)}</summary>
        <p className="dim small">{isStandalone ? 'Included in this file.' : 'Stored with the app; these four measures work without calling the World Bank.'}</p>
        {!readOnly && !isStandalone && <button className="btn wide" disabled={busy} onClick={async () => {
          setBusy(true); setError('');
          try { const next = await refreshWorldBank(snapshot); setSnapshot(next); onNotice(next.retrievedAt === snapshot.retrievedAt ? 'You have the latest published snapshot.' : 'New snapshot cached. Choose an indicator to use its updated observations.'); }
          catch (failure) { setError(failure.message); }
          finally { setBusy(false); }
        }}>{busy ? 'Checking published snapshot…' : 'Check for a published data update'}</button>}
      </details>}
    </>}
  </>;
}

export function AtlasCountryDetail({ region, onClose, onFocus, isFocus, ignoreDismiss, children }) {
  const state = useStore();
  const year = yearAt(state.timeline, state.frameIndex);
  const names = [state.timeline.label, ...Object.keys(state.timeline.series || {})].filter((name, index, all) => all.indexOf(name) === index);
  return <RegionPanel region={region} onClose={onClose} readOnly onFocus={onFocus} isFocus={isFocus} ignoreDismiss={ignoreDismiss}>
    {children}
    {names.map(label => {
      const series = state.timeline.series[label], source = state.sources.series[label];
      if (!series || !source) return null;
      const value = series.values[region.key]?.[year], note = source.notes?.[region.key]?.[year];
      return <section className="panel-section" key={label}><h3>{label}</h3><p className="country-value">{value == null ? '— No observation' : formatNumber(value)} <small>{year}</small></p><p className="dim small">{source.unit}{source.retrievedAt ? ` · retrieved ${source.retrievedAt.slice(0, 10)}` : ' · calculated from the indicators below'}</p>
        {note?.status && <p>Status: {note.status}</p>}{note?.footnote && <p>Footnote: {note.footnote}</p>}
        <TrendChart years={series.years} values={series.values[region.key]} label={label} />
        <details><summary>Yearly values & source</summary><p>{source.sourceOrganization || source.name}</p>{source.code && <a href={source.url || `https://data.worldbank.org/indicator/${source.code}`} target="_blank" rel="noreferrer">{source.code} · {source.source || 'World Bank'} · {source.license}</a>}<div className="atlas-table"><table><thead><tr><th>Year</th><th>{source.unit}</th><th>Status / note</th></tr></thead><tbody>{series.years.map(y => <tr key={y}><th>{y}</th><td>{series.values[region.key]?.[y] ?? '—'}</td><td>{[source.notes?.[region.key]?.[y]?.status, source.notes?.[region.key]?.[y]?.footnote].filter(Boolean).join(' · ') || '—'}</td></tr>)}</tbody></table></div></details>
      </section>;
    })}
  </RegionPanel>;
}

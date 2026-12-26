import { useEffect, useMemo, useState } from 'react';
import { commit, getState, normalizeTimeline, set, useStore } from '../../store.js';
import { atlasDocument, comparisonInfo, indicatorSeries, WDI_CATALOG, wbLabel } from '../../worldBank.js';
import { loadWorldBank, refreshWorldBank } from '../../worldBankCache.js';
import { yearAt } from '../../timeline.js';
import { formatNumber } from '../../choropleth.js';
import { RegionPanel } from '../common/RegionPanel.jsx';
import { download } from '../common/download.jsx';
import { CountryScatter, TrendChart } from './AtlasCharts.jsx';

function applyIndicator(snapshot, options, initialize = false) {
  const state = getState();
  if (state.viewOnly || state.destination !== 'explore') return;
  const previousYear = yearAt(state.timeline, state.frameIndex);
  const doc = atlasDocument(snapshot, options, state.timeline);
  const index = doc.timeline.years.indexOf(previousYear);
  (initialize ? set : commit)({ ...doc, timeline: normalizeTimeline(doc.timeline), choropleth: { ...state.choropleth, ...doc.choropleth } });
  set({ frameIndex: index < 0 ? doc.timeline.years.length - 1 : index, playing: false, onboarded: true, ...(options.mode === 'maps' ? { view: 'map' } : {}) });
}

export function AtlasPanel({ readOnly, onNotice }) {
  const state = useStore();
  const [snapshot, setSnapshot] = useState(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState(''), [topic, setTopic] = useState('All'), [busy, setBusy] = useState(false), [aggregate, setAggregate] = useState('WLD');
  useEffect(() => {
    let live = true;
    loadWorldBank().then(data => {
      if (!live) return;
      setSnapshot(data); setError('');

    }).catch(failure => { if (live) setError(failure.message); });
    return () => { live = false; };
  }, [attempt]);
  const atlas = state.atlas || { a: WDI_CATALOG[0].code, b: '', mode: 'single', op: 'ratio' };
  const storedA = useMemo(() => Object.entries(state.sources.series || {}).find(([, source]) => source?.code === atlas.a), [state.sources.series, atlas.a]);
  const storedB = useMemo(() => Object.entries(state.sources.series || {}).find(([, source]) => source?.code === atlas.b), [state.sources.series, atlas.b]);
  const a = snapshot && { ...snapshot.indicators[atlas.a], ...(storedA?.[1] || {}) };
  const b = snapshot?.indicators[atlas.b] && { ...snapshot.indicators[atlas.b], ...(storedB?.[1] || {}) };
  const year = yearAt(state.timeline, state.frameIndex) || a?.latestYear;
  const change = patch => { try { applyIndicator(snapshot, { ...atlas, ...patch }); setError(''); } catch (failure) { setError(failure.message); } };
  const first = useMemo(() => storedA ? { label: storedA[0], ...state.timeline.series[storedA[0]], source: storedA[1] } : snapshot && indicatorSeries(snapshot.indicators[atlas.a]), [state.timeline, storedA, snapshot, atlas.a]);
  const second = useMemo(() => storedB ? { label: storedB[0], ...state.timeline.series[storedB[0]], source: storedB[1] } : snapshot?.indicators[atlas.b] && indicatorSeries(snapshot.indicators[atlas.b]), [state.timeline, storedB, snapshot, atlas.b]);
  const coverage = first ? Object.values(first.values).filter(values => values[year] != null).length : 0;
  const list = WDI_CATALOG.filter(item => (topic === 'All' || topic === item.topic) && `${item.title} ${item.code} ${item.topic}`.toLowerCase().includes(query.toLowerCase()));
  const aggregateRow = a?.observations.find(row => row.aggregate && row.country === aggregate && row.year === year);
  return <>
    <p className="atlas-intro">Follow a measure through time. Select a country to see its observations and source notes.</p>
    {error && <div className="callout" role="alert">{error} {!snapshot && <button className="btn" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Retry loading snapshot</button>}</div>}
    {!snapshot ? !error && <p role="status">Loading the bundled World Bank snapshot…</p> : <>
      {readOnly && <p className="callout">This presentation uses the observations embedded in its link. Make an editable copy to choose another indicator.</p>}
      <label className="control-label">Search indicators<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="GDP, population, health…" /></label>
      <label className="control-label">Topic<select value={topic} onChange={event => setTopic(event.target.value)}>{['All', 'Economy', 'People', 'Health'].map(value => <option key={value}>{value}</option>)}</select></label>
      <div className="indicator-catalog" aria-label="WDI indicator catalog">{list.map(item => <button key={item.code} className={`indicator-card ${state.atlas && atlas.a === item.code ? 'active' : ''}`} disabled={readOnly} aria-pressed={!!state.atlas && atlas.a === item.code} onClick={() => change({ a: item.code, mode: 'single', b: '' })}>
        <strong>{item.title}</strong><span>{item.unit} · {item.topic}</span><small>Latest available: {snapshot.indicators[item.code].latestYear}</small>
      </button>)}{!list.length && <p>No indicators match this search.</p>}</div>
      {a && <>
        <section className="panel-section"><h3>{a.name}</h3><p className="atlas-code">{a.code}</p>
          <div className="atlas-stats"><span><strong>{coverage}</strong> mapped observations · {year || 'choose a year'}</span><span><strong>{a.latestYear}</strong> latest available year</span></div>
          <p className="dim small">Unit: {a.unit}. Coverage varies by year. — means no observation; missing values are never interpolated.</p>
          {!readOnly && <label className="control-label">Map scale<select value={state.choropleth.scale} onChange={event => commit({ choropleth: { ...state.choropleth, scale: event.target.value } })}><option value="linear">Linear</option><option value="log">Logarithmic · positive values</option><option value="quantile">Quantiles</option></select></label>}
          <details><summary>Definition, source & rights</summary><p>{a.definition}</p><p><strong>Providers:</strong> {a.sourceOrganization}</p><p>World Bank · World Development Indicators · API source 2</p><p>Retrieved {a.retrievedAt.slice(0, 10)} · API last updated {a.lastUpdated || 'not supplied'}</p><p><a href={a.url} target="_blank" rel="noreferrer">Indicator and license</a> · <a href={a.termsUrl} target="_blank" rel="noreferrer">Data terms</a> · <a href={a.apiUrl} target="_blank" rel="noreferrer">API observations</a></p><p>{a.licenseCaveat}</p><p className="callout">Values use the World Bank’s statistical economies and the modern map. This crosswalk makes no claim about borders or historical ownership.</p></details>
        </section>
        {!readOnly && <section className="panel-section"><h3>Compare indicators</h3>
          <label className="control-label">Indicator B<select value={atlas.b} onChange={event => change({ b: event.target.value, mode: event.target.value ? 'chart' : 'single' })}><option value="">Choose a second indicator…</option>{WDI_CATALOG.map(item => <option key={item.code} value={item.code}>{wbLabel(item)}</option>)}</select></label>
          {b && <><label className="control-label">Comparison view<select value={atlas.mode} onChange={event => change({ mode: event.target.value })}><option value="single">Indicator A map</option><option value="chart">Country A/B chart</option><option value="maps">Synchronized map A / map B</option><option value="calculate">Calculated map</option></select></label>
            <label className="control-label">Calculation<select value={atlas.op} onChange={event => change({ op: event.target.value })}><option value="ratio">A / B · ratio</option><option value="difference" disabled={!!comparisonInfo(a, b, 'difference').error}>A − B · difference</option><option value="percent" disabled={!!comparisonInfo(a, b, 'percent').error}>A as % of B</option></select></label>
            {a.dimension !== b.dimension && <p className="dim small">Different units: subtraction and percentages are unavailable. Ratio units: {comparisonInfo(a, b).unit}.</p>}
            <p className="dim small">Only overlapping observation years and countries are compared. Missing operands and zero denominators produce no value.</p>
            {atlas.mode === 'maps' && <p className="callout">Two synchronized 2D maps share projection, pan, zoom, selection and year. The 3D switch shows indicator A on one globe.</p>}
          </>}
        </section>}
        {atlas.mode === 'chart' && first && second && <CountryScatter a={first} b={second} year={year} selected={state.selection} onSelect={selection => set({ selection, playing: false })} />}
        {a.retrievedAt === snapshot.retrievedAt && <details className="panel-section"><summary>Aggregates · separate from the map</summary><label className="control-label">World Bank group<select value={aggregate} onChange={event => setAggregate(event.target.value)}>{snapshot.countries.filter(country => country.region.id === 'NA' && a.observations.some(row => row.country === country.id)).map(country => <option key={country.id} value={country.id}>{country.name}</option>)}</select></label><p>{year}: {aggregateRow?.value == null ? '— No observation' : `${formatNumber(aggregateRow.value)} ${a.unit}`}</p><p className="dim small">Aggregate rows are not countries and do not color the map.</p></details>}
        <details className="panel-section"><summary>Ingestion & identity report</summary><p>{a.report.total.toLocaleString()} rows · {a.report.nulls.toLocaleString()} null values · {a.report.aggregateRows.toLocaleString()} aggregate rows excluded from mapping.</p><p>{snapshot.crosswalk.entries.length} explicit country matches. {snapshot.crosswalk.unmatched.map(row => row.worldBankId).join(', ') || 'No unmatched identifiers'}.</p><ul>{snapshot.crosswalk.unmatched.map(row => <li key={row.worldBankId}>{row.name} ({row.worldBankId}): {row.reason}</li>)}</ul><p>{a.report.revisionBaseline ? `${a.report.revisions.length} revised observations since ${a.report.revisionBaseline}.` : 'Initial snapshot; no earlier vintage is available for revision comparison.'}</p>
          <button className="btn" onClick={() => download('world-bank-ingestion-report.json', JSON.stringify({ retrievedAt: snapshot.retrievedAt, crosswalk: snapshot.crosswalk, indicators: Object.fromEntries(Object.entries(snapshot.indicators).map(([code, indicator]) => [code, indicator.report])) }, null, 2), 'application/json')}>Download full report and crosswalk</button>
        </details>
      </>}
      <p className="dim small">Packaged snapshot: {snapshot.retrievedAt.slice(0, 10)} · {location.protocol === 'file:' ? 'Offline edition · no network required' : 'Bundled locally; browsing does not call the World Bank API'}</p>
      {!readOnly && location.protocol !== 'file:' && <button className="btn wide" disabled={busy} onClick={async () => {
        setBusy(true); setError('');
        try { const next = await refreshWorldBank(snapshot); setSnapshot(next); onNotice(next.retrievedAt === snapshot.retrievedAt ? 'You have the latest published snapshot.' : 'New snapshot cached. Choose an indicator to use its updated observations.'); }
        catch (failure) { setError(failure.message); }
        finally { setBusy(false); }
      }}>{busy ? 'Checking published snapshot…' : 'Check for a published data update'}</button>}
    </>}
  </>;
}

export function AtlasCountryDetail({ region, onClose, onFocus, isFocus, onClearFocus, ignoreDismiss, children }) {
  const state = useStore();
  const year = yearAt(state.timeline, state.frameIndex);
  const names = [state.timeline.label, ...Object.keys(state.timeline.series || {})].filter((name, index, all) => all.indexOf(name) === index);
  return <RegionPanel region={region} onClose={onClose} readOnly onFocus={onFocus} isFocus={isFocus} onClearFocus={onClearFocus} ignoreDismiss={ignoreDismiss}>
    {children}
    {names.map(label => {
      const series = state.timeline.series[label], source = state.sources.series[label];
      if (!series || !source) return null;
      const value = series.values[region.key]?.[year], note = source.notes?.[region.key]?.[year];
      return <section className="panel-section" key={label}><h3>{label}</h3><p className="country-value">{value == null ? '— No observation' : formatNumber(value)} <small>{year}</small></p><p className="dim small">{source.unit}{source.retrievedAt ? ` · retrieved ${source.retrievedAt.slice(0, 10)}` : ' · calculated from the indicators below'}</p>
        {note?.status && <p>Status: {note.status}</p>}{note?.footnote && <p>Footnote: {note.footnote}</p>}
        <TrendChart years={series.years} values={series.values[region.key]} label={label} />
        <details><summary>Yearly values & source</summary><p>{source.sourceOrganization || source.name}</p>{source.code && <a href={`https://data.worldbank.org/indicator/${source.code}`} target="_blank" rel="noreferrer">{source.code} · World Bank · {source.license}</a>}<div className="atlas-table"><table><thead><tr><th>Year</th><th>{source.unit}</th><th>Status / note</th></tr></thead><tbody>{series.years.map(y => <tr key={y}><th>{y}</th><td>{series.values[region.key]?.[y] ?? '—'}</td><td>{[source.notes?.[region.key]?.[y]?.status, source.notes?.[region.key]?.[y]?.footnote].filter(Boolean).join(' · ') || '—'}</td></tr>)}</tbody></table></div></details>
      </section>;
    })}
  </RegionPanel>;
}

import { useEffect, useMemo, useState } from 'react';
import { loadCatalog } from '../../measures/load.js';
import { filtersOf, searchMeasures } from '../../measures/catalog.js';
import { PROVIDERS } from '../../measures/featured.js';
import { SearchSelect } from './SearchSelect.jsx';

const PAGE = 25;

/** Finds one measure among all of them. The list is fetched when it is first shown. */
export function MeasureSearch({ label, chosen, onChoose, disabled = false }) {
  const [catalog, setCatalog] = useState(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState(''), [source, setSource] = useState(''), [topic, setTopic] = useState(''), [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let live = true;
    loadCatalog().then(({ measures }) => { if (live) { setCatalog(measures); setError(''); } }).catch((failure) => { if (live) setError(failure.message); });
    return () => { live = false; };
  }, [attempt]);
  const filters = useMemo(() => (catalog ? filtersOf(catalog) : null), [catalog]);
  const provider = source.includes(':') ? '' : source;
  const results = useMemo(() => (catalog ? searchMeasures(catalog, query, { provider, source: provider ? '' : source, topic }) : []), [catalog, query, provider, source, topic]);
  const narrow = (apply) => (value) => { apply(value); setShown(PAGE); };
  if (error) return <div className="callout" role="alert">{error} <button className="btn" onClick={() => { setError(''); setAttempt((n) => n + 1); }}>Try again</button></div>;
  if (!catalog) return <p role="status" className="dim small">Loading the list of measures…</p>;
  return <div className="measure-search">
    <label className="control-label">{label}
      <input type="search" value={query} placeholder="Such as schooling, CO2 or trade" autoComplete="off" spellCheck={false} onChange={(event) => narrow(setQuery)(event.target.value)} />
    </label>
    <div className="measure-filters">
      <SearchSelect label="Source" value={source} onChange={narrow(setSource)}
        options={[{ value: '', label: 'All sources' }, ...Object.entries(PROVIDERS).map(([value, name]) => ({ value, label: `All of ${name === 'World Bank' ? 'the World Bank' : 'the United Nations'}` })), ...filters.sources]} />
      <SearchSelect label="Topic" value={topic} onChange={narrow(setTopic)} options={[{ value: '', label: 'All topics' }, ...filters.topics]} />
    </div>
    <p className="dim small" role="status">{results.length ? `${results.length.toLocaleString('en-US')} ${results.length === 1 ? 'measure' : 'measures'}` : 'Nothing matches. Try fewer words, or another source or topic.'}</p>
    <ul className="measure-results">{results.slice(0, shown).map((one) => <li key={one.id}>
      <button className="measure-result" disabled={disabled} aria-pressed={chosen === one.id} onClick={() => onChoose(one.id)}>
        <strong>{one.name}{one.unit ? ` (${one.unit})` : ''}</strong>
        <span>{PROVIDERS[one.provider]} · {one.source.trim()} · {one.count} countries · {one.first ? `${one.first}–${one.latest}` : `latest ${one.latest}`}{one.splits > 1 ? ` · ${one.splits} splits` : ''}</span>
      </button></li>)}</ul>
    {results.length > shown && <button className="btn wide" onClick={() => setShown((n) => n + PAGE)}>Show more</button>}
  </div>;
}

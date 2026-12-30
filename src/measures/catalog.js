// The searchable list of every measure. The files are written by scripts/measures/.
import { fold } from '../optionSearch.js';

/** The compact files, as one list of objects. */
export function expandCatalog({ wb, un }) {
  const text = (measure) => ({ ...measure, text: fold(`${measure.name} ${measure.unit || ''} ${measure.id} ${measure.source}`) });
  return [
    ...(un?.measures || []).map(([id, name, unit, source, topic, splits, count, first, latest]) => text({
      id, name, unit, provider: 'un', sourceKey: `un:${un.sources[source].id}`, source: un.sources[source].name, topics: [un.topics[topic]], splits, count, first, latest, main: true })),
    ...(wb?.measures || []).map(([id, name, source, topics, count, latest, license]) => text({
      id, name, unit: '', provider: 'wb', sourceKey: `wb:${wb.sources[source].id}`, sourceId: wb.sources[source].id, source: wb.sources[source].name,
      topics: topics.map((topic) => wb.topics[topic]), count, latest, license: wb.licenses[license], main: wb.sources[source].id === '2' }))
  ];
}

/** Every typed word must appear. The main databases and the widest coverage come first. */
export function searchMeasures(catalog, query, { provider = '', source = '', topic = '' } = {}) {
  const words = fold(query).split(/\s+/).filter(Boolean), whole = words.join(' ');
  const rank = (m) => (whole && fold(m.name).startsWith(whole) ? 1000 : 0) + (m.main ? 500 : 0) + m.count;
  return catalog
    .filter((m) => (!provider || m.provider === provider) && (!source || m.sourceKey === source) && (!topic || m.topics.includes(topic)) && words.every((word) => m.text.includes(word)))
    .map((m) => [rank(m), m]).sort((a, b) => b[0] - a[0]).map(([, m]) => m);
}

export function filtersOf(catalog) {
  const sources = new Map(), topics = new Map();
  for (const m of catalog) {
    const one = sources.get(m.sourceKey) || { value: m.sourceKey, label: `${m.provider === 'un' ? 'UN' : 'World Bank'}: ${m.source.trim()}`, count: 0 };
    one.count++; sources.set(m.sourceKey, one);
    for (const topic of m.topics) if (topic) topics.set(topic, (topics.get(topic) || 0) + 1);
  }
  return {
    sources: [...sources.values()].map(({ count, ...one }) => ({ ...one, label: `${one.label} (${count.toLocaleString('en-US')})` })),
    topics: [...topics].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([value]) => ({ value, label: value }))
  };
}

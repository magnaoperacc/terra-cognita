import { useState } from 'react';
import { commit, getState, useStore } from '../../store.js';
import { CalculationSelect } from '../common/CalculationSelect.jsx';
import { hasTimeline } from '../../timeline.js';

export function DerivedFields({ fields }) {
  const { derived, timeline } = useStore();
  const [name, setName] = useState('');
  const [a, setA] = useState(''), [b, setB] = useState(''), [op, setOp] = useState('ratio');
  const operation = op === 'yoy' && !hasTimeline(timeline) ? 'ratio' : op;
  const names = fields.filter((field) => field.kind === 'numeric').map((field) => field.field);
  const firstNames = operation === 'yoy' ? [...new Set([timeline.label, ...Object.keys(timeline.series || {})])].filter(Boolean) : names;
  const left = firstNames.includes(a) ? a : firstNames[0] || '', right = names.includes(b) ? b : names[1] || names[0] || '';
  const add = () => {
    commit({ derived: [...getState().derived, { name: name.trim(), a: left, b: right, op: operation }] });
    setName('');
  };
  return <section className="panel-section derived-fields"><h3>Calculated fields</h3>
    <label className="control-label">Field A<select value={left} onChange={(event) => setA(event.target.value)}>{firstNames.map((field) => <option key={field}>{field}</option>)}</select></label>
    <CalculationSelect value={operation} onChange={setOp} yearOverYear={hasTimeline(timeline)} />
    {operation !== 'yoy' && <label className="control-label">Field B<select value={right} onChange={(event) => setB(event.target.value)}>{names.map((field) => <option key={field}>{field}</option>)}</select></label>}
    <label className="control-label">Name<input placeholder="New field name" value={name} onChange={(event) => setName(event.target.value)} /></label>
    <button className="btn" disabled={!name.trim() || !left || names.includes(name.trim()) || derived.some((item) => item.name === name.trim()) || (op === 'yoy' && !hasTimeline(timeline))} onClick={add}>Add calculated field</button>
    {derived.map((item, index) => <div key={item.name}>{item.name} <button className="link-btn" onClick={() => commit({ derived: derived.filter((_, i) => i !== index) })}>Remove</button></div>)}
  </section>;
}

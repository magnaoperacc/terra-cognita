import { useMemo, useRef, useState } from 'react';



import { useStore, commit, getState } from '../../store.js';
import { switchableFields } from '../../timeline.js';




import { useDismiss } from '../dismiss.js';
import { DISMISS_LEVEL } from '../dismiss.js';


// --- field switch ---------------------------------------------------------------

/**
 * Which column of a multi-column dataset is on the map.
 *
 * Deliberately narrow. It appears only when there is a real choice to make —
 * two or more fields in ordinary imported data — and never while a timeline is
 * loaded, because a timeline's measure is chosen in the timeline dock, beside
 * the controls that play it. Offering both here produced a switch that listed a
 * timeline's placeholder name next to a real column and looked like a bug,
 * because it was one.
 *
 * Not offered on a view-only link: the scale belongs to the measure, so
 * switching would drop the clamps and category colours the sharer set.
 */
export function FieldSwitch({ fields }) {
  const { timeline, choropleth, viewOnly } = useStore((s) => s);
  const options = useMemo(() => switchableFields(fields, timeline), [fields, timeline]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useDismiss(ref, () => setOpen(false), { enabled: open, level: DISMISS_LEVEL.popover });

  if (viewOnly || !options.length) return null;

  const choose = (field) => {
    const st = getState();
    commit({
      choropleth: {
        ...st.choropleth,
        field: field.field,
        kind: field.kind,
        ramp: field.kind === 'categorical' ? 'categories' : (st.choropleth.ramp || 'blues'),
        // Clamps and category colours belong to the measure they were set on.
        min: null, max: null, midpoint: null, categoryColors: {}
      }
    });
  };

  return (
    // `data-panel-keep` marks this as chrome rather than "outside": opening it
    // must not dismiss whatever panel the user already had open, which is the
    // whole point of a control that floats over the map.
    <div className={`field-switch ${open ? 'open' : ''}`} ref={ref} data-panel-keep>
      <button
        className="btn field-switch-toggle"
        aria-expanded={open}
        aria-controls="field-switch-list"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="cu-label dim">Showing</span>
        <span className="field-switch-current">{choropleth.field || 'Nothing'}</span>
        <span className="field-switch-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id="field-switch-list" className="field-switch-list" role="group" aria-label="Field shown on the map">
          {options.map((field) => (
            <button
              key={field.field}
              className={`btn ${choropleth.field === field.field ? 'active' : ''}`}
              aria-pressed={choropleth.field === field.field}
              onClick={() => { choose(field); setOpen(false); }}
            >
              {field.field}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

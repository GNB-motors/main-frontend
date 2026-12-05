import { movedHere } from './gstRegistrations';
import './locationGst.css';

/**
 * The locations a GST registration covers, as a checklist (the Assign panel).
 * A location on another registration says so and moves here when ticked; a
 * location left unticked by every registration gets no e-way bills.
 */
export default function GstLocationPicker({
  branches,
  selected,
  onChange,
  registration,
  registrations,
  busy,
}) {
  const ids = branches.map((b) => String(b._id));
  const all = ids.length > 0 && ids.every((id) => selected.includes(id));
  const moving = new Map(
    movedHere(selected, registration, registrations).map((m) => [String(m.branch._id), m.from]),
  );
  const elsewhere = new Map();
  for (const other of registrations) {
    if (registration && other.key === registration.key) continue;
    for (const b of other.branches) elsewhere.set(String(b._id), other.gstin);
  }
  const toggle = (id) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <fieldset className="lgst-picker" disabled={busy}>
      <div className="lgst-picker-head">
        <legend>Locations</legend>
        <button
          type="button"
          className="tops-link"
          onClick={() => onChange(all ? [] : ids)}
          aria-pressed={all}
        >
          {all ? 'Clear all' : 'Select all'}
        </button>
      </div>
      <ul className="lgst-picker-list">
        {branches.map((branch) => {
          const id = String(branch._id);
          const checked = selected.includes(id);
          const from = moving.get(id);
          const onOther = elsewhere.get(id);
          const inputId = `lgst-loc-${id}`;
          return (
            <li key={id}>
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                onChange={() => toggle(id)}
                aria-label={branch.name}
              />
              <label htmlFor={inputId}>
                <span className="lgst-picker-name">{branch.name}</span>
                <span className="lgst-picker-sub">
                  {from
                    ? `On ${from} now · moves to this registration`
                    : onOther
                      ? `On ${onOther}`
                      : [branch.city, branch.isDefault ? 'Default' : null]
                          .filter(Boolean)
                          .join(' · ') || 'No GST registration yet'}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

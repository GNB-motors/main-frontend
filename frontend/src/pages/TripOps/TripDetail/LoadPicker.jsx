import '../shared/tripOps.css';
import './tripDetail.css';

/** Which load the paper / party cards are about, when the trip carries several. */
export default function LoadPicker({ loads, value, onChange }) {
  if (!loads || loads.length < 2) return null;
  return (
    <div className="tdx-load-picker">
      <span id="tdx-load-picker-label">Load</span>
      <div className="tops-segment" role="group" aria-labelledby="tdx-load-picker-label">
        {loads.map((load, index) => (
          <button
            key={load._id}
            type="button"
            aria-pressed={value === load._id}
            onClick={() => onChange(load._id)}
          >
            {`Load ${index + 1}`}
            {load.material?.text ? <span>{load.material.text}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

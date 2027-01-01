import { NOT_KNOWN } from './tollCrossingFacts';

/** One line of the crossing drawer: a label, a value, and what the value rests on. */
export default function CrossingFact({ label, note, children }) {
  return (
    <div className="tcd-fact">
      <dt>{label}</dt>
      <dd>
        <span>{children || NOT_KNOWN}</span>
        {note && <span className="tcd-note">{note}</span>}
      </dd>
    </div>
  );
}

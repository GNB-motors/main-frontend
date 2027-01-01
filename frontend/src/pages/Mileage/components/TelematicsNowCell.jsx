import telematicsLoadNow from '../telematicsLoadNow';

/** Where the truck stands right now, whatever dates are picked. */
export default function TelematicsNowCell({ row }) {
  const now = telematicsLoadNow(row);
  return (
    <div className="tmil-now">
      <span className={`tmil-pill tmil-pill--${now.tone}`}>{now.label}</span>
      {now.when || now.place ? (
        <span className="tmil-sub" title={now.place || undefined}>
          {[now.when, now.place].filter(Boolean).join(' · ')}
        </span>
      ) : null}
    </div>
  );
}

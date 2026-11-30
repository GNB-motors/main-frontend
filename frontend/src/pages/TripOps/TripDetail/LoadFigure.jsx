import './tripDetail.css';

/** A small figure on a load card: label, value (dashed when estimated, grey when unknown), note. */
export default function LoadFigure({ label, text, unknown, estimated, note }) {
  const cls = [unknown && 'is-unknown', estimated && 'is-estimated'].filter(Boolean).join(' ');
  return (
    <div>
      <span>{label}</span>
      <strong className={cls || undefined}>{text}</strong>
      {note ? <small>{note}</small> : null}
    </div>
  );
}

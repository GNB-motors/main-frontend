import './tripOps.css';

/** Says what is missing, why, and what to do next — never an empty frame (skill §10). */
export default function OpsEmpty({ title, children, action = null }) {
  return (
    <div className="tops-empty">
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

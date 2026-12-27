export default function StatTile({ label, value, tone, hint = undefined }) {
  return (
    <div className="cluster-inset flex flex-col gap-1 p-4" title={hint}>
      <span className="cluster-eyebrow">{label}</span>
      <span className="num text-xl font-bold" style={{ color: tone }}>
        {value}
      </span>
    </div>
  );
}

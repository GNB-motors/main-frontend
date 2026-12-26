/** The server capped the range, so the replay is a thinner drawing of the same days. */
export default function TruncatedNotice({ shown, totalCount }) {
  return (
    <div className="rtool-note" role="status">
      Showing {shown.toLocaleString('en-IN')}
      {totalCount ? ` of ${totalCount.toLocaleString('en-IN')}` : ''} position fixes, sampled evenly
      across the whole range. Pick a shorter range to see every fix.
    </div>
  );
}

import { comparisonRows } from './comparisonRows';

const NOTHING = '—';

/** The message, the photo and our own data, side by side. */
const FillComparison = ({ draft }) => {
  const rows = comparisonRows(draft);
  if (rows.length === 0) return null;
  return (
    <section className="ra-section-card rv-compare">
      <h3 className="ra-section-card__title" id="rv-compare-title">
        Message, photo and our data
      </h3>
      <div className="rv-compare__scroll">
        <table aria-labelledby="rv-compare-title">
          <thead>
            <tr>
              <th scope="col">Detail</th>
              <th scope="col">Message</th>
              <th scope="col">Photo</th>
              <th scope="col">Our data</th>
              <th scope="col">Difference</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                <td>{row.message || NOTHING}</td>
                <td>{row.photo || NOTHING}</td>
                <td>{row.ours || NOTHING}</td>
                <td className={`rv-diff rv-diff--${row.diff.tone}`}>{row.diff.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!draft.chatProof && (
        <p className="rv-compare__note">The chat message itself is not linked to this fill.</p>
      )}
    </section>
  );
};

export default FillComparison;

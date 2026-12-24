import EmptyState from '../../components/cluster/EmptyState';
import { inr } from './tollsView';

export default function RankingTab({ ranking }) {
  const rows = ranking?.drivers || [];
  if (!rows.length) {
    return (
      <EmptyState
        title="No driver tolls in this window"
        hint="Driver totals appear when toll charges are recorded in the selected month. Charges without a driver assignment are shown as unattributed."
      />
    );
  }
  return (
    <table className="tolls-table">
      <thead>
        <tr>
          <th>Driver</th>
          <th className="num">Trips</th>
          <th className="num">Charges</th>
          <th className="num">Known amount</th>
          <th className="num">Unreconciled estimates</th>
          <th className="num">Unknown</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.driverId || 'unattributed'}>
            <td>{row.driverName || (row.driverId ? 'Assigned driver' : 'Unattributed')}</td>
            <td className="num">{row.trips}</td>
            <td className="num">{row.charges}</td>
            <td className="num">
              {inr(row.knownInr)}
              {!row.complete && <span className="tolls-flag">lower bound</span>}
            </td>
            <td className="num">{row.unreconciledEstimates}</td>
            <td className="num">{row.unknownPasses || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import { useState } from 'react';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import CostListPage from './CostListPage';

/**
 * Every cost line in the period (handoff row 35), newest first. Mount it with a
 * `key` built from the filters, so a filter change starts again from page one.
 */
export default function CostListCard({ params }) {
  const [cursors, setCursors] = useState([null]);
  const empty = (
    <tbody>
      <tr>
        <td colSpan={8} aria-label="No costs">
          <OpsEmpty title="No costs match these filters">
            Change the dates, truck or cost head, or add a cost from a trip’s page.
          </OpsEmpty>
        </td>
      </tr>
    </tbody>
  );
  return (
    <OpsCard flush title="All costs" subtitle="Refunds show as negative amounts">
      <div className="tops-table-wrap">
        <table className="tops-table">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Title</th>
              <th scope="col">Cost head</th>
              <th scope="col">Truck</th>
              <th scope="col">Trip</th>
              <th scope="col">Payment</th>
              <th scope="col">Paid by</th>
              <th scope="col" className="is-num">
                Amount
              </th>
            </tr>
          </thead>
          {cursors.map((cursor, index) => (
            <CostListPage
              key={cursor || 'first'}
              params={params}
              cursor={cursor}
              isLast={index === cursors.length - 1}
              onEmpty={empty}
              onMore={(next) =>
                setCursors((list) => (list.includes(next) ? list : [...list, next]))
              }
            />
          ))}
        </table>
      </div>
    </OpsCard>
  );
}

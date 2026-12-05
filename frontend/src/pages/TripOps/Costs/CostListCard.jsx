import OpsTable from '../shared/OpsTable';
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
      <OpsTable
        columns={[
          { key: 'column0', label: 'Date' },
          { key: 'column1', label: 'Title' },
          { key: 'column2', label: 'Cost head' },
          { key: 'column3', label: 'Truck' },
          { key: 'column4', label: 'Trip' },
          { key: 'column5', label: 'Payment' },
          { key: 'column6', label: 'Paid by' },
          { key: 'column7', label: 'Amount', align: 'right' },
        ]}
        body={
          <>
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
          </>
        }
      />
    </OpsCard>
  );
}

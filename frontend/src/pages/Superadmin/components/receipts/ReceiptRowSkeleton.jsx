import Skel from './Skel';

// One bar per cell of a receipt row, so the table keeps its shape when the receipts land.
const CELLS = [
  { key: 'truck', w: 96 },
  { key: 'time', w: 104 },
  { key: 'litres', w: 52, className: 'ra-right' },
  { key: 'amount', w: 66, className: 'ra-right' },
  { key: 'odometer', w: 74, className: 'ra-right' },
  { key: 'station', w: 118 },
  { key: 'driver', w: 96 },
  { key: 'check', w: 84, h: 22, round: true },
  { key: 'status', w: 120, h: 23, round: true },
];

function ReceiptRowSkeleton() {
  return (
    <tr aria-hidden="true">
      <td className="ra-table__td-select">
        <Skel w={16} h={16} />
      </td>
      {CELLS.map(({ key, w, h = 13, round, className }) => (
        <td key={key} className={className}>
          <Skel w={w} h={h} round={round} />
        </td>
      ))}
      <td className="ra-center">
        <div className="ra-row-actions">
          <Skel w={30} h={30} radius={8} />
        </div>
      </td>
    </tr>
  );
}

export default ReceiptRowSkeleton;

import CellHint from '../../../components/ui/CellHint.jsx';
import { Button } from '../../../components/ui/button';
import RegionSketch from './RegionSketch.jsx';
import { memberTitle, regionSpread, regionTitle, regionWhy } from './model/regionRows.js';

/** The groups of one tab: where it is, how big, how busy, why it was grouped. */
export default function RegionTable({ items, action, onOpen }) {
  return (
    <div className="pi-table-wrap">
      <table className="pi-table pi-region-table">
        <thead>
          <tr>
            <th aria-label="Sketch" />
            <th>Place</th>
            <th>Stop points</th>
            <th className="pi-num">Visits</th>
            <th>Why grouped</th>
            <th aria-label="Action" />
          </tr>
        </thead>
        <tbody>
          {items.map((r) => {
            const title = regionTitle(r);
            const why = regionWhy(r);
            return (
              <tr key={r._id}>
                <td>
                  <RegionSketch region={r} />
                </td>
                <td className="pi-region-name">
                  <CellHint
                    label={title}
                    details={(r.members || []).slice(0, 6).map(memberTitle)}
                    ariaLabel={title}
                    align="start"
                  >
                    {title}
                  </CellHint>
                </td>
                <td className="pi-region-spread">{regionSpread(r)}</td>
                <td className="pi-num">
                  {r.visits != null ? r.visits.toLocaleString('en-IN') : '—'}
                </td>
                <td className="pi-region-reason">
                  <CellHint label="Why grouped" value={why} ariaLabel={why} align="start">
                    {why}
                  </CellHint>
                </td>
                <td className="pi-num">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${action} ${title}`}
                    onClick={() => onOpen(r)}
                  >
                    {action}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

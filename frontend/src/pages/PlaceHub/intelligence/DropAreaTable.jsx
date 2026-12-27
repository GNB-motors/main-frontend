const NAME_SOURCE = {
  REGISTER: 'your register',
  FACILITY: 'a confirmed drop place',
  OSM: 'map',
  GOOGLE: 'Google',
  MANAGER: 'you',
};

/** The market areas drops are named after. Nothing to answer here. */
export default function DropAreaTable({ items }) {
  return (
    <div className="pi-table-wrap">
      <table className="pi-table">
        <thead>
          <tr>
            <th>Drop area</th>
            <th>Named from</th>
            <th className="pi-num">Drops</th>
            <th className="pi-num">Radius</th>
          </tr>
        </thead>
        <tbody>
          {items.map((z) => (
            <tr key={z._id}>
              <td>{z.name || 'Unnamed area'}</td>
              <td>{NAME_SOURCE[z.nameSource] || '—'}</td>
              <td className="pi-num">{z.memberCount ?? '—'}</td>
              <td className="pi-num">
                {z.radiusM != null ? `${(z.radiusM / 1000).toFixed(1)} km` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { inr } from './tollsView';

const GROUPS = [
  ['car', 'Car'],
  ['lcv', 'LCV'],
  ['bus', 'Bus / 2 axle'],
  ['multiaxle', '3 axle'],
  ['axle_4_6', '4–6 axle'],
  ['axle_7_plus', '7+ axle'],
  ['hcm', 'Heavy construction'],
];

/** Published tariffs used by trip pricing, without invented gate/review data. */
export default function PlazaMasterTab({ plazas = [] }) {
  return (
    <div className="tolls-plazas">
      <p className="tolls-lede">
        Published single-journey tariffs. A dash means no positive tariff is on file for that class.
        Trip pricing uses the tariff effective when the crossing happened and the applicable return
        fare.
      </p>
      <div className="tolls-table-wrap">
        <table className="tolls-table">
          <thead>
            <tr>
              <th>Plaza</th>
              <th>State</th>
              {GROUPS.map(([key, label]) => (
                <th key={key} className="num">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {plazas.map((plaza) => (
              <tr key={plaza.sourceKey}>
                <td>
                  <div className="tolls-strong">{plaza.name}</div>
                  <div className="tolls-sub">{plaza.sourceKey}</div>
                </td>
                <td>{plaza.state || '—'}</td>
                {GROUPS.map(([key]) => {
                  const fare = plaza.rates?.[`${key}_single`];
                  return (
                    <td key={key} className="num">
                      {Number.isFinite(fare) && fare > 0 ? inr(fare) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

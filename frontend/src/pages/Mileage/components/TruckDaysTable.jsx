import { DASH } from '@/utils/redesign/format';
import { dayNotes, dayReason } from '../truckDays';
import { humanDate } from '../mileageDates';
import { num, wholeKm, withApprox } from '../telematicsFormat';
import telematicsMileageRate from '../telematicsMileageRate';

/** The days, newest first. A day without data keeps its row and says why it is empty. */
export default function TruckDaysTable({ days, rangeFrom, showDiesel }) {
  return (
    <table className="tdays-table">
      <thead>
        <tr>
          <th scope="col">Day</th>
          <th scope="col" className="is-num">
            km
          </th>
          {showDiesel ? (
            <>
              <th scope="col" className="is-num">
                Diesel, L
              </th>
              <th scope="col" className="is-num">
                km/L
              </th>
            </>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {days.map((day) => {
          const reason = dayReason(day);
          const rate = telematicsMileageRate(day);
          return (
            <tr key={day.date} className={reason ? 'is-empty' : undefined}>
              <th scope="row">
                {humanDate(`${day.date}T00:00:00+05:30`)}
                {[reason, ...dayNotes(day, rangeFrom)].filter(Boolean).map((note) => (
                  <small key={note}>{note}</small>
                ))}
              </th>
              <td className="is-num">
                {withApprox(wholeKm(day.distanceKm), day.distanceSource === 'GPS')}
              </td>
              {showDiesel ? (
                <>
                  <td className="is-num">{num(day.fuelL, 1, 0)}</td>
                  <td className="is-num">
                    {rate.value == null ? DASH : withApprox(num(rate.value, 2), rate.approx)}
                  </td>
                </>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

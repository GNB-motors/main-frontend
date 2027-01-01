import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { inr, num } from '@/utils/formatMoney';
import { hoursLabel } from '../PlaceHub/model/placeLabels';

const time = (hours, stops) =>
  hours > 0 ? `${hoursLabel(hours)} in ${num(stops)} ${stops === 1 ? 'stop' : 'stops'}` : '—';

/**
 * The trucks behind the key-on time. Their GPS box says that the key was on,
 * not that the engine ran, so the cost is the most it can have been.
 */
export default function KeyOnTrucks({ trucks, limitMin }) {
  const limit = limitMin == null ? 'your idle limit' : `${num(limitMin)} min`;
  return (
    <div className="idle-key-on-scroll">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Truck</TableHead>
            <TableHead scope="col">Stops of {limit} or more</TableHead>
            <TableHead scope="col">Shorter stops</TableHead>
            <TableHead scope="col" className="idle-key-on-num">
              Cost at most
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {trucks.map((t) => (
            <TableRow key={t.registrationNumber}>
              <TableCell>{t.registrationNumber}</TableCell>
              <TableCell>{time(t.longHours, t.longStops)}</TableCell>
              <TableCell>{time(t.shortHours, t.shortStops)}</TableCell>
              <TableCell className="idle-key-on-num">
                {t.rupees == null ? 'Not known' : inr(t.rupees)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

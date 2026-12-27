import { formatNum, formatPct } from '../../utils/formatters';
import StatTile from './StatTile.jsx';

const known = (value, format = formatNum) => (value == null ? '—' : format(value));

/** The page's numbers. Every truck counts once, also with two GPS boxes. */
export default function CoverageTiles({ numbers }) {
  const tiles = [
    { label: 'Trucks in your fleet', value: known(numbers.inFleet), tone: 'var(--cluster-text)' },
    {
      label: 'Reporting now',
      value: known(numbers.reportingNow),
      tone: 'var(--ok)',
      hint: 'Trucks in your fleet that sent a signal in the last 24 hours.',
    },
    {
      label: 'Not in your fleet yet',
      value: known(numbers.notInFleet),
      tone: 'var(--caution)',
      hint: 'A GPS account lists the truck, but nobody added it here.',
    },
    {
      label: 'In your fleet, no GPS',
      value: known(numbers.inFleetNoGps),
      tone: 'var(--inert)',
      hint: 'No GPS account lists the truck and it sent nothing in the last 7 days.',
    },
    {
      label: 'Coverage',
      value: known(numbers.coveragePct, formatPct),
      tone: 'var(--cluster-text)',
      hint: 'Of the trucks on any of your GPS accounts, how many are in your fleet.',
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {tiles.map((tile) => (
        <StatTile key={tile.label} {...tile} />
      ))}
    </div>
  );
}

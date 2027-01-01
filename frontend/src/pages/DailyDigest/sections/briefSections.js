import { Clock, TrendingDown, Droplet } from 'lucide-react';
import { formatLitres, formatNum } from '../../../utils/formatters';

// Excess idling (stops over the org's limit) is a slice of "Idling cost" and fuel over
// expected overlaps "Low-mileage loss", so these cards stand apart from the
// ₹ impact card and are never added to its total.
export const BRIEF_SECTION = {
  excessIdling: {
    c: '#C56200',
    icon: Clock,
    col: 'Idling',
    detail: (v) => (v.durationMin ? `${formatNum(v.durationMin)} min` : '—'),
    sub: 'estimated diesel cost of stops over your idle limit',
    clean: 'No stop went over your idle limit.',
  },
  fuelOverModel: {
    c: '#9333EA',
    icon: Droplet,
    col: 'Extra diesel',
    detail: (v) => (v.excessL ? formatLitres(v.excessL) : '—'),
    sub: 'estimated cost of diesel used above the expected amount',
    clean: 'No higher-than-expected diesel use was flagged.',
  },
};

export const BRIEF_FALLBACK = {
  c: '#C2323A',
  icon: TrendingDown,
  col: 'Detail',
  detail: () => '—',
  sub: 'lost today',
  clean: 'Nothing to report today.',
};

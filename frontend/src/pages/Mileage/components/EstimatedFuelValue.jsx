import ToneBadge from '../../../components/redesign/ToneBadge';
import { formatINR } from '../../../utils/formatters';

const estimateLabel = 'Estimate from the Daily Digest diesel price for this fill';

/** A rate or an amount nobody billed yet: always tagged as estimated. */
export default function EstimatedFuelValue({ value, rate = false }) {
  return (
    <span className="num mhub-estimate-value" title={estimateLabel}>
      {formatINR(value, { decimals: 2 })}
      {rate && '/L'}
      <span className="mhub-sub">
        <ToneBadge tone="watch">Estimated</ToneBadge>
      </span>
    </span>
  );
}

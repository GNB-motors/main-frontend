import { describeError } from '@/errors/errorMessages';
import EmptyRangeNotice from './EmptyRangeNotice.jsx';
import UnavailableNotice from './UnavailableNotice.jsx';

/** Why there is no replay. A failed request, an empty range and a wrong date each read differently. */
export default function ReplayProblem({ problem, registrationNumber }) {
  if (!problem) return null;
  if (problem.kind === 'empty') return <EmptyRangeNotice registrationNumber={registrationNumber} />;
  if (problem.kind === 'failed')
    return (
      <UnavailableNotice
        title="This replay could not be loaded."
        message={describeError(problem.cause).message}
        error={problem.cause}
        onRetry={problem.retry}
      />
    );
  return (
    <div className="rtool-load-error" role="alert">
      {problem.text}
    </div>
  );
}

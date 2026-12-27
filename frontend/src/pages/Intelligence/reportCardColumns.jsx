import MetricDisputeButton from '../../components/learning/MetricDisputeButton';
import { formatDuration, formatNumber } from '@/utils/redesign/format';
import { ScoreChange } from './ReportCardsBriefing';
import { humanizeDates, isInternalBasis } from './intelligenceModel';

export const GRADES = [
  {
    id: 'all',
    label: 'All grades',
  },
  {
    id: 'EXCELLENT',
    label: 'Excellent',
  },
  {
    id: 'GOOD',
    label: 'Good',
  },
  {
    id: 'FAIR',
    label: 'Fair',
  },
  {
    id: 'FALLING',
    label: 'Falling off',
  },
  {
    id: 'NOT_ENOUGH_DATA',
    label: 'Insufficient data',
  },
];

const gradeLabel = (card) =>
  GRADES.find((entry) => entry.id === card.grade)?.label || 'Insufficient data';

/**
 * The one thing to know about a truck: its first problem or strength, or, when it
 * could not be graded, why not.
 */
export const truckFinding = (card) =>
  card.problems?.[0]?.label ||
  card.strengths?.find((finding) => finding.key !== 'CRUISE')?.label ||
  (card.grade === 'NOT_ENOUGH_DATA' ? card.headline : null) ||
  null;

/** The columns of the truck cards or the driver cards. */
export default function reportCardColumns({
  subject,
  // True while no driver has a score: the records are shown without grades.
  allUngraded,
  hasTruckFindings,
  sharedBasis,
  onOpen,
}) {
  return [
    {
      key: 'name',
      label: subject === 'driver' ? 'Driver' : 'Truck',
      render: (card) => (
        <button
          type="button"
          className="intelligence-table-open"
          aria-label={`Open the full card for ${card.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpen(card);
          }}
        >
          {subject === 'driver' ? (
            <span className="intel-driver-identity">
              <span className="intel-driver-avatar" aria-hidden="true">
                {card.name
                  ?.split(/\s+/)
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>
              <span>
                {card.name}
                <small>
                  {card.assignmentCoverage?.trucks?.join(' · ') || 'Assigned truck not available'}
                </small>
              </span>
            </span>
          ) : (
            card.name
          )}
          {card.make ? (
            <small>
              {card.make} {card.model || ''}
            </small>
          ) : null}
        </button>
      ),
    },
    // No driver has a grade yet: a column of "Insufficient data" promises one.
    !allUngraded && {
      key: 'grade',
      label: 'Assessment',
      render: (card) => (
        <span
          className={`intel-assessment-grade intel-assessment-grade--${card.grade || 'NOT_ENOUGH_DATA'}`}
        >
          {gradeLabel(card)}
        </span>
      ),
    },
    !allUngraded
      ? {
          key: 'score',
          label: 'Score',
          align: 'right',
          render: (card) =>
            card.score == null ? (
              <span className="text-[var(--rd-ink-3)]">—</span>
            ) : (
              <span className="intel-score">
                <span className="intel-score-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.max(0, Math.min(100, card.score))}%`,
                    }}
                  />
                </span>
                {formatNumber(card.score)}
                <MetricDisputeButton
                  subjectType={subject.toUpperCase()}
                  subjectId={card.id}
                  metric="INTELLIGENCE_SCORE"
                  label={`${subject === 'driver' ? 'Driver' : 'Truck'} score`}
                  value={Number.isFinite(card.score) ? Math.round(card.score) : null}
                />
              </span>
            ),
        }
      : null,
    !allUngraded
      ? {
          key: 'trend',
          label: 'Score change (7 days)',
          render: (card) => <ScoreChange history={card.scoreHistory} score={card.score} />,
        }
      : null,
    allUngraded
      ? {
          key: 'assignments',
          label: 'Assignments',
          align: 'right',
          render: (card) => card.assignmentCoverage?.assignmentCount ?? '—',
        }
      : null,
    allUngraded
      ? {
          key: 'measuredDays',
          label: 'Measured days',
          align: 'right',
          render: (card) => card.assignmentCoverage?.measuredDays ?? '—',
        }
      : null,
    subject === 'driver' && {
      key: 'completedTrips',
      label: 'Recorded deliveries',
      align: 'right',
      render: (card) => card.assignmentCoverage?.completedTrips ?? '—',
    },
    subject === 'driver' && {
      key: 'idleMinutes',
      label: 'Recorded idling',
      align: 'right',
      render: (card) =>
        card.assignmentCoverage?.idleMinutes == null
          ? '—'
          : formatDuration(card.assignmentCoverage.idleMinutes),
    },
    {
      key: 'distance',
      label: 'Distance',
      align: 'right',
      render: (card) =>
        card.kmInPeriod == null ? (
          <span className="text-[var(--rd-ink-3)]">Not measured</span>
        ) : (
          `${formatNumber(card.kmInPeriod)} km`
        ),
    },
    !allUngraded &&
      (subject === 'driver' || hasTruckFindings) && {
        key: 'finding',
        label: 'Key finding',
        render: (card) => (
          <span className="intel-cell-wrap">
            {subject === 'vehicle'
              ? humanizeDates(truckFinding(card)) || '—'
              : humanizeDates(card.headline) || 'No assessment available'}
            {!sharedBasis && card.basis?.basis && !isInternalBasis(card.basis.basis) ? (
              <small className="intelligence-table-basis">{humanizeDates(card.basis.basis)}</small>
            ) : null}
          </span>
        ),
      },
  ].filter(Boolean);
}

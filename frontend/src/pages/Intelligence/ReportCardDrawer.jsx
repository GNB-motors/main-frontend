import Link from '@/components/redesign/FleetLink';
import { toISTDateString } from '@/utils/dateUtils';
import { MapPinned, X } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import InsightChip from '@/components/redesign/InsightChip';
import ToneBadge from '@/components/redesign/ToneBadge';
import { formatNumber } from '@/utils/redesign/format';
import { intelligenceLink, trackLink } from '@/utils/redesign/links';
import { isInternalBasis } from './intelligenceModel';

const GRADE_LABEL = {
  EXCELLENT: 'Excellent',
  GOOD: 'Good',
  FAIR: 'Fair',
  FALLING: 'Falling off',
  NOT_ENOUGH_DATA: 'Insufficient data',
};

const GRADE_TONE = {
  EXCELLENT: 'good',
  GOOD: 'info',
  FAIR: 'info',
  FALLING: 'watch',
  NOT_ENOUGH_DATA: 'info',
};

/**
 * ReportCardDrawer — the whole card, with the moments behind it.
 *
 * Every claim on the card can be followed: the strengths and problems are
 * links to the exact moments, and the card ends with the screens where this
 * truck or driver shows up again.
 */
export default function ReportCardDrawer({ card, open, onOpenChange }) {
  if (!card) return null;

  const isDriver = card?.subject === 'driver';
  // No driver can be scored yet: "Insufficient data" would promise a grade.
  const showGrade = Boolean(card?.grade) && !(isDriver && card.score == null);
  // "See all its idling" opens the card's own period, not the page's default.
  const periodFrom = toISTDateString(card.periodFrom);
  const periodTo = toISTDateString(card.periodTo);
  // "See on map" must open the same assessment window, not today: a scorecard
  // is read for a past period, so a last-24h window shows no route for it.
  // Build a full-IST-day span [periodFrom 00:00, periodTo 23:59:59]; fall back
  // to the last 24h only when the card carries no period.
  const hasPeriod = Boolean(periodFrom && periodTo);
  const mapFrom = hasPeriod
    ? `${periodFrom}T00:00:00+05:30`
    : new Date(Date.now() - 24 * 60 * 60 * 1000);
  const mapTo = hasPeriod ? `${periodTo}T23:59:59+05:30` : new Date();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="intel-assessment-drawer max-w-md border-[var(--rd-line)] bg-[var(--rd-card)]">
        <SheetHeader className="border-[var(--rd-line)] px-5 py-4">
          <div className="min-w-0">
            <SheetTitle className="text-[16px] text-[var(--rd-ink)]">
              {card?.name ?? ''}
              {card?.make ? (
                <span className="font-normal text-[var(--rd-ink-2)]">{` · ${card.make}`}</span>
              ) : null}
            </SheetTitle>
            <SheetDescription className="mt-1 text-[13px] text-[var(--rd-ink-2)]">
              {card?.headline ?? ''}
            </SheetDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close the card"
            className="rounded-full p-1 text-[var(--rd-ink-3)] hover:bg-[var(--rd-card-2)] hover:text-[var(--rd-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rd-brand-2)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {showGrade ? (
              <ToneBadge tone={GRADE_TONE[card.grade] ?? 'info'}>
                {GRADE_LABEL[card.grade] ?? card.grade}
              </ToneBadge>
            ) : null}
            {card?.score !== null && card?.score !== undefined ? (
              <span className="text-[13px] text-[var(--rd-ink-2)] tabular-nums">
                {`Score ${formatNumber(card.score)}`}
              </span>
            ) : null}
            {card?.phoneNumber ? (
              <span className="text-[13px] text-[var(--rd-ink-2)]">{card.phoneNumber}</span>
            ) : null}
          </div>

          {card.rank != null ? (
            <p className="intel-assessment-rank">
              Rank {card.rank} of {card.rankedCount} graded records
            </p>
          ) : null}
          {card.periodFrom && card.periodTo ? (
            <p className="intel-assessment-period">
              Assessment period · {periodFrom} → {periodTo}
            </p>
          ) : null}
          {card?.score != null ? (
            <p className="intel-assessment-period">
              {(card.strengths?.length || 0) + (card.problems?.length || 0)} recorded measures
              support this assessment.
            </p>
          ) : null}
          {isDriver && card.assignmentCoverage ? (
            <section className="intel-driver-coverage" aria-label="Assignment coverage">
              <h3>Assignment coverage</h3>
              <dl>
                <div>
                  <dt>Assignments</dt>
                  <dd>{formatNumber(card.assignmentCoverage.assignmentCount)}</dd>
                </div>
                <div>
                  <dt>Measured days</dt>
                  <dd>{formatNumber(card.assignmentCoverage.measuredDays)}</dd>
                </div>
                {card.assignmentCoverage.completedTrips != null ? (
                  <div>
                    <dt>Recorded deliveries</dt>
                    <dd>{formatNumber(card.assignmentCoverage.completedTrips)}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Distance</dt>
                  <dd>
                    {card.kmInPeriod == null
                      ? 'Not measured'
                      : `${formatNumber(card.kmInPeriod)} km`}
                  </dd>
                </div>
              </dl>
              <p>Distance covers fully assigned days with recorded readings.</p>
              <div className="intel-driver-trucks">
                {card.assignmentCoverage.trucks.map((reg) => (
                  <Link key={reg} to={`/vehicles/${encodeURIComponent(reg)}`}>
                    {reg} →
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
          {card?.strengths?.length ? (
            <section className="flex flex-col gap-2">
              <h3 className="m-0 text-[13px] font-semibold text-[var(--rd-ink)]">What went well</h3>
              <div className="flex flex-wrap gap-1.5">
                {card.strengths.map((chip) => (
                  <InsightChip key={`${chip.key}-${chip.label}`} chip={chip} size="sm" />
                ))}
              </div>
            </section>
          ) : null}

          {card?.problems?.length ? (
            <section className="flex flex-col gap-2">
              <h3 className="m-0 text-[13px] font-semibold text-[var(--rd-ink)]">What to fix</h3>
              <div className="flex flex-col gap-2">
                {card.problems.map((chip) => (
                  <div key={`${chip.key}-${chip.label}`} className="flex flex-col gap-1">
                    <InsightChip chip={chip} size="sm" />
                    {chip.advice ? (
                      <p className="m-0 text-[12px] leading-relaxed text-[var(--rd-ink-2)]">
                        {chip.advice}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {card?.basis?.text ? (
            <section className="flex flex-col gap-1">
              <h3 className="m-0 text-[13px] font-semibold text-[var(--rd-ink)]">
                What this is based on
              </h3>
              <p className="m-0 text-[13px] leading-relaxed text-[var(--rd-ink-2)]">
                {card.basis.text}
              </p>
              {card.basis.basis && !isInternalBasis(card.basis.basis) ? (
                <p className="m-0 text-[12px] text-[var(--rd-ink-3)]">{card.basis.basis}</p>
              ) : null}
            </section>
          ) : null}

          <section className="flex flex-col gap-2">
            <h3 className="m-0 text-[13px] font-semibold text-[var(--rd-ink)]">See it yourself</h3>
            <div className="flex flex-wrap gap-2">
              {!isDriver && card?.id ? (
                <Link
                  to={trackLink({ reg: card.id, from: mapFrom, to: mapTo })}
                  className="inline-flex items-center gap-1.5 rounded-[var(--rd-radius-xs)] border border-[var(--rd-line-strong)] bg-[var(--rd-card)] px-2.5 py-1 text-[13px] font-semibold text-[var(--rd-ink)] no-underline hover:bg-[var(--rd-card-2)]"
                >
                  <MapPinned size={14} aria-hidden="true" />
                  See on map
                </Link>
              ) : null}
              <Link
                to={intelligenceLink(
                  isDriver
                    ? { tab: 'idling', driver: card?.id, from: periodFrom, to: periodTo }
                    : { tab: 'idling', vehicle: card?.id, from: periodFrom, to: periodTo },
                )}
                className="inline-flex items-center gap-1.5 rounded-[var(--rd-radius-xs)] border border-[var(--rd-line-strong)] bg-[var(--rd-card)] px-2.5 py-1 text-[13px] font-semibold text-[var(--rd-ink)] no-underline hover:bg-[var(--rd-card-2)]"
              >
                {isDriver ? 'See all their idling' : 'See all its idling'}
              </Link>
              <Link
                to={intelligenceLink(
                  isDriver
                    ? { tab: 'overspeed', driver: card?.id, from: periodFrom, to: periodTo }
                    : { tab: 'overspeed', vehicle: card?.id, from: periodFrom, to: periodTo },
                )}
                className="inline-flex items-center gap-1.5 rounded-[var(--rd-radius-xs)] border border-[var(--rd-line-strong)] bg-[var(--rd-card)] px-2.5 py-1 text-[13px] font-semibold text-[var(--rd-ink)] no-underline hover:bg-[var(--rd-card-2)]"
              >
                {isDriver ? 'See all their overspeeds' : 'See all its overspeeds'}
              </Link>
            </div>

            {!isDriver && card.id ? (
              <Link
                to={`/vehicles/${encodeURIComponent(card.id)}`}
                className="intel-assessment-open-profile"
              >
                Open truck →
              </Link>
            ) : null}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

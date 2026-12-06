import { ExternalLink } from 'lucide-react';
import ToneBadge from '@/components/redesign/ToneBadge';
import {
  actionLabel,
  autopilotText,
  countdownText,
  etaText,
  isLoud,
  kindLabel,
  stateLabel,
  stateTone,
  whyText,
} from './papersModel';

/**
 * One paper of the board.
 *
 * A paper that will make it is quiet: a green line and no colour that shouts.
 * A paper that will not make it is loud, and carries the number that says
 * how late, the arrival we expect, what the autopilot did, and — under every
 * number — the sentence that explains it.
 */
export default function PaperCard({ paper, now, onAction, onOpen, busy }) {
  const countdown = countdownText(paper.deadlineAt, now);
  const eta = etaText(paper.eta, now);
  const loud = isLoud(paper.state);
  const autopilot = autopilotText(paper.autopilot);
  const why = whyText(paper.why);

  return (
    <article
      className={`rounded-[var(--rd-radius)] border bg-[var(--rd-card)] p-4 shadow-[var(--rd-shadow)] ${
        loud ? 'border-[var(--rd-watch)]' : 'border-[var(--rd-line)]'
      }`}
      data-testid={`paper-${paper.id}`}
      data-state={paper.state}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 truncate text-[15px] font-semibold text-[var(--rd-ink)]">
            {kindLabel(paper.kind)}
            {paper.number ? ` · ${paper.number}` : ''}
          </h3>
          <p className="m-0 mt-0.5 text-[13px] text-[var(--rd-ink-2)]">
            {paper.vehicleReg || 'Truck unknown'}
            {paper.label ? ` · ${paper.label}` : ''}
          </p>
        </div>
        <ToneBadge tone={stateTone(paper.state)}>{stateLabel(paper.state)}</ToneBadge>
      </header>

      <dl className="mt-3 grid gap-2 sm:grid-cols-3">
        <div>
          <dt className="text-[12px] text-[var(--rd-ink-3)]">Runs out</dt>
          <dd className="m-0">
            <button
              type="button"
              className="rounded-[var(--rd-radius)] text-[15px] font-semibold text-[var(--rd-ink)] underline-offset-4 hover:underline"
              aria-label={`Open the history of ${paper.number || 'this paper'}`}
              onClick={() => onOpen?.(paper)}
            >
              {countdown}
            </button>
            <p className="m-0 text-[12px] text-[var(--rd-ink-3)]">
              {paper.deadlineAt ? 'Click to see what was already done' : 'No deadline on this paper'}
            </p>
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-[var(--rd-ink-3)]">Truck</dt>
          <dd className="m-0 text-[15px] font-semibold text-[var(--rd-ink)]">{eta.main}</dd>
          <p className="m-0 text-[12px] text-[var(--rd-ink-3)]">{eta.detail}</p>
        </div>
        <div>
          <dt className="text-[12px] text-[var(--rd-ink-3)]">Autopilot</dt>
          <dd className="m-0 text-[15px] font-semibold text-[var(--rd-ink)]">{autopilot}</dd>
        </div>
      </dl>

      {why ? (
        <p className="mt-2 mb-0 text-[12px] leading-relaxed text-[var(--rd-ink-3)]">{why}</p>
      ) : null}

      {paper.actions?.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {paper.actions.map((action) =>
            action.url ? (
              <a
                key={action.code || action.label}
                className="inline-flex items-center gap-1.5 rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rd-ink)] no-underline hover:underline"
                href={action.url}
                target="_blank"
                rel="noreferrer"
              >
                {actionLabel(action)}
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            ) : (
              <button
                key={action.code || action.label}
                type="button"
                className="rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rd-ink)] disabled:opacity-50"
                disabled={busy}
                onClick={() => onAction?.(action)}
              >
                {actionLabel(action)}
              </button>
            ),
          )}
        </div>
      ) : null}
    </article>
  );
}

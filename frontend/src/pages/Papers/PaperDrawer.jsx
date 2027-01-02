import { X } from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';
import useCopy from '@/i18n/useCopy';
import OpsNote from '../TripOps/shared/OpsNote';
import OpsPill from '../TripOps/shared/OpsPill';
import OpsRows from '../TripOps/shared/OpsRows';
import PaperHistory from './PaperHistory';
import PaperSteps from './PaperSteps';
import PAPERS_COPY from './copy';
import { openActions } from './paperActions';
import {
  arrival,
  autopilot,
  kindText,
  shownState,
  stateText,
  stateTone,
  timeLeft,
  whenText,
  whyText,
} from './papersModel';

/**
 * One paper: how long is left and why it is here, the facts behind that, what
 * already happened, and the steps a person can take. `children` is the form of a
 * step, kept inside the sheet so a press in the form does not close the sheet.
 */
export default function PaperDrawer({ paper, now, asOf, busy, onAct, onClose, children }) {
  const { t, locale } = useCopy(PAPERS_COPY);
  const state = shownState(paper, now);
  const left = timeLeft(paper, now, t);
  const eta = arrival(paper, now, t, locale);
  const pilot = autopilot(paper, t);
  const ends = whenText(paper.deadlineAt, locale, now);
  const steps = openActions(paper, state);

  return (
    <Sheet open onOpenChange={(next) => (next ? null : onClose())}>
      <SheetContent className="papers-drawer max-w-[460px]">
        <header className="papers-drawer-head">
          <div>
            <SheetTitle className="papers-drawer-title">
              {paper.vehicleReg || t('notOnRecord')}
            </SheetTitle>
            <SheetDescription className="papers-drawer-sub">
              {[kindText(paper.kind, t), paper.number].filter(Boolean).join(' · ')}
            </SheetDescription>
          </div>
          <SheetClose className="papers-drawer-close" aria-label={t('close')}>
            <X size={18} aria-hidden="true" />
          </SheetClose>
        </header>

        <div className="papers-drawer-body">
          <div className="papers-drawer-lead">
            <strong className={`papers-drawer-left papers-left--${left.tone}`}>
              {left.text === '—' ? stateText(state, t) : left.text}
            </strong>
            {left.text === '—' ? null : (
              <OpsPill tone={stateTone(state)}>{stateText(state, t)}</OpsPill>
            )}
          </div>
          <OpsNote tone={state === 'AT_RISK' ? 'warn' : state === 'EXPIRED' ? 'bad' : 'neutral'}>
            {whyText(paper, now, t)}
          </OpsNote>

          <OpsRows
            rows={[
              { label: t('colEnds'), value: ends, missing: t('noEnd') },
              {
                label: t('colArrival'),
                value: eta.known ? eta.text : null,
                missing: eta.text,
              },
              ...(eta.latest
                ? [{ label: t('arrivalLatest'), value: eta.latest, bad: Boolean(eta.late) }]
                : []),
              { label: t('colAutopilot'), value: pilot.text },
            ]}
          />
          <div className="papers-drawer-note">
            {eta.known ? null : <p>{eta.reason}</p>}
            <p>{pilot.why}</p>
          </div>

          <PaperHistory paperId={paper.id} asOf={asOf} now={now} />
        </div>

        {steps.length ? (
          <footer className="papers-drawer-foot">
            <PaperSteps actions={steps} busy={busy} onAct={(action) => onAct(paper, action)} />
          </footer>
        ) : null}
        {children}
      </SheetContent>
    </Sheet>
  );
}

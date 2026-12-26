import {
  X,
  Calendar,
  ArrowRight,
  Pencil,
  Clock,
  Activity,
  Zap,
  Gauge,
  Radio,
  SignalZero,
} from 'lucide-react';
import { formatIst, formatIstDate } from '../../utils/redesign/format';
import TrackRangePicker from './TrackRangePicker.jsx';

const STATE_STYLES = {
  overspeed: {
    badge: 'bg-red-500/15 border-red-500/30 text-red-600 dark:text-red-400',
    Icon: Zap,
  },
  moving: {
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400',
    Icon: Gauge,
  },
  idling: {
    badge: 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400',
    Icon: Activity,
  },
  stopped: {
    badge: 'bg-purple-500/15 border-purple-500/30 text-purple-700 dark:text-purple-400',
    Icon: Radio,
  },
  silent: {
    badge: 'bg-slate-500/10 border-slate-500/30 text-slate-600 dark:text-slate-300',
    Icon: SignalZero,
  },
};

/** The top row of the timeline: the moment, the truck's state, and the range. */
export default function TrackTimelineHeader({
  time,
  state,
  distanceText,
  isPlaying,
  from,
  to,
  onApplyRange,
  onExit,
}) {
  const { badge, Icon } = STATE_STYLES[state?.kind] ?? STATE_STYLES.silent;

  return (
    <div className="lt-replay-header flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-2">
      <div className="lt-replay-telemetry flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <div className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-1.5 text-white shadow-sm dark:bg-slate-800 font-medium shrink-0">
          <Calendar size={13} className="text-blue-400 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-200">
            {time ? formatIstDate(time) : '—'}
          </span>
          <span className="text-slate-500 font-bold">·</span>
          <Clock size={13} className="text-blue-400 shrink-0" aria-hidden="true" />
          <span className="tabular-nums text-[13px] font-bold text-white tracking-wide">
            {time ? formatIst(time, { withDate: false }) : '—'}
          </span>
          {isPlaying && (
            <span className="ml-1 flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-ping" />
              Playing
            </span>
          )}
        </div>

        {state ? (
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold shrink-0 ${badge}`}
          >
            <Icon size={13} aria-hidden="true" />
            <span className="tabular-nums">{state.label}</span>
          </div>
        ) : null}

        {distanceText ? (
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800/70 dark:text-slate-300 shrink-0">
            <Activity size={13} className="text-indigo-500 shrink-0" aria-hidden="true" />
            <span className="font-semibold tabular-nums">{distanceText}</span>
          </div>
        ) : null}
      </div>

      <div className="lt-replay-actions flex shrink-0 items-center gap-2">
        {onApplyRange ? (
          <TrackRangePicker
            key={`${from?.getTime()}:${to?.getTime()}`}
            from={from}
            to={to}
            onApply={onApplyRange}
            trigger={
              <button
                type="button"
                className="lt-replay-range"
                aria-label="Change journey date range"
                title="Change replay range (IST)"
              >
                <span className="lt-replay-range-icon">
                  <Calendar size={16} aria-hidden="true" />
                </span>
                {from && to ? (
                  <>
                    <span className="lt-replay-range-value">
                      <span className="lt-replay-range-label">From</span>
                      <span>{formatIst(from, { withDate: true })}</span>
                    </span>
                    <ArrowRight size={14} className="lt-replay-range-arrow" aria-hidden="true" />
                    <span className="lt-replay-range-value">
                      <span className="lt-replay-range-label">
                        To <span className="lt-replay-range-zone">IST</span>
                      </span>
                      <span>{formatIst(to, { withDate: true })}</span>
                    </span>
                  </>
                ) : (
                  <span className="lt-replay-range-value">
                    Choose date range <span className="lt-replay-range-label">IST</span>
                  </span>
                )}
                <span className="lt-replay-range-edit">
                  <Pencil size={13} aria-hidden="true" />
                </span>
              </button>
            }
          />
        ) : null}
        <button
          type="button"
          onClick={onExit}
          aria-label="Leave Track mode"
          title="Leave Track mode"
          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

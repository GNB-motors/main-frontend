import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Puzzle, RefreshCw, Truck, X } from 'lucide-react';

const STEPS = [
  {
    id: 1,
    short: 'Extension',
    title: 'Open the gnbedge extension in Chrome',
    description:
      'Click the blue gnbedge truck icon in the top-right corner of Chrome, next to the address bar.',
    tip: 'Don’t see it? Click the puzzle-piece icon and pin gnbedge.',
    tipTone: 'info',
  },
  {
    id: 2,
    short: 'Reconnect',
    title: 'Click “Reconnect” on the EXPIRED card',
    description:
      'Click Reconnect in the red banner at the top or on the red-bordered card marked EXPIRED.',
    tip: 'Do NOT click “Clear data” — that disconnects your healthy accounts too.',
    tipTone: 'warn',
  },
  {
    id: 3,
    short: 'Sign in',
    title: 'Sign in to Tata FleetEdge in the new tab',
    description:
      'Enter the registered mobile/email and password for the expired account, then keep the tab open ~10 seconds after login.',
    tip: 'Make sure the account matches the ID shown on the expired card.',
    tipTone: 'info',
  },
  {
    id: 4,
    short: 'Confirm',
    title: 'Check that status turns green (CONNECTED)',
    description:
      'Reopen the gnbedge popup and refresh this page. The badge should switch from EXPIRED to CONNECTED.',
    tip: 'Past trips, fuel logs, and alerts stay safe while disconnected.',
    tipTone: 'ok',
  },
];

function StepGraphic({ step }) {
  if (step === 1) {
    return (
      <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] text-slate-600">
          <span className="h-2 w-2 rounded-full bg-red-400" />
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="ml-2 truncate font-medium">GNB Edge · Live tracking</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-3">
          <div className="min-w-0 flex-1 truncate rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-500">
            app.gnbedge.in/live-tracking
          </div>
          <div className="relative shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-red-500 bg-blue-50 text-blue-600 ring-4 ring-red-100">
              <Truck size={15} />
            </div>
            <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
              1
            </span>
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 text-slate-400">
            <Puzzle size={14} />
          </div>
        </div>
        <div className="border-t border-red-200 bg-red-50 px-3 py-1.5 text-center text-[11px] font-semibold text-red-700">
          Click the glowing gnbedge truck icon here
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="mx-auto w-full max-w-[270px] overflow-hidden rounded-xl border border-slate-200 bg-white text-[11px] shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-1.5">
          <span className="flex items-center gap-1 font-bold text-slate-800">
            <Truck size={12} className="text-blue-600" /> gnbedge
          </span>
          <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
            OWNER
          </span>
        </div>
        <div className="space-y-2 p-2.5">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-2">
            <span className="text-slate-700">
              <b>Session</b> expired
            </span>
            <span className="relative inline-flex shrink-0 items-center gap-1 rounded-md border-2 border-red-500 bg-white px-2 py-0.5 font-semibold text-slate-800 ring-2 ring-red-100">
              <RefreshCw size={10} /> Reconnect
              <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white">
                A
              </span>
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-red-300 border-l-4 border-l-red-500 p-2">
            <span className="rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-600">
              ● EXPIRED
            </span>
            <span className="relative inline-flex items-center gap-1 rounded-md border-2 border-red-500 bg-red-50 px-2 py-0.5 font-semibold text-red-600 ring-2 ring-red-100">
              <RefreshCw size={10} /> RECONNECT
              <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white">
                B
              </span>
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px]">
          <span className="text-slate-500">View logs</span>
          <span className="font-semibold text-red-500 line-through">Clear data (skip!)</span>
        </div>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="mx-auto w-full max-w-[270px] space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-[11px] shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
          <span className="font-bold text-blue-600">TATA FleetEdge</span>
          <span className="text-[10px] text-slate-400">fleetedge.home.tatamotors</span>
        </div>
        <div className="rounded-lg border-2 border-red-500 px-2.5 py-1.5 font-mono text-slate-700">
          Registered mobile / email
        </div>
        <div className="rounded-lg border-2 border-red-500 px-2.5 py-1.5 text-slate-500">
          ••••••••••
        </div>
        <div className="rounded-lg bg-blue-600 py-1.5 text-center font-semibold text-white">
          Sign In
        </div>
        <div className="rounded-full bg-amber-50 px-2.5 py-1 text-center text-[10px] font-semibold text-amber-700">
          Keep tab open ~10 sec after login
        </div>
      </div>
    );
  }

  return (
    <div className="grid w-full grid-cols-2 gap-2.5 text-[11px]">
      <div className="rounded-xl border border-red-200 border-l-4 border-l-red-500 bg-white p-3 opacity-80">
        <div className="text-[10px] font-bold uppercase text-red-600">Before</div>
        <span className="mt-1.5 inline-block rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-600">
          ● EXPIRED
        </span>
        <div className="mt-1.5 text-[10px] text-slate-500">0 vehicles · pulled —</div>
      </div>
      <div className="rounded-xl border-2 border-emerald-500 border-l-4 border-l-emerald-500 bg-white p-3 shadow-sm">
        <div className="text-[10px] font-bold uppercase text-emerald-600">After</div>
        <span className="mt-1.5 inline-block rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
          ● CONNECTED
        </span>
        <div className="mt-1.5 text-[10px] font-medium text-emerald-700">Pulling live vehicles</div>
      </div>
    </div>
  );
}

export default function FleetEdgeConnectGuideModal({ onClose }) {
  const [index, setIndex] = useState(0);
  const current = STEPS[index];
  const isFirst = index === 0;
  const isLast = index === STEPS.length - 1;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(STEPS.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const tipClass =
    current.tipTone === 'warn'
      ? 'border-amber-200 bg-amber-50 text-amber-800'
      : current.tipTone === 'ok'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-blue-100 bg-blue-50 text-blue-800';

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fe-guide-title"
        className="w-full max-w-2xl max-h-[calc(100vh-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <Info size={16} />
            </span>
            <div className="min-w-0">
              <h2 id="fe-guide-title" className="truncate text-sm font-bold text-slate-900">
                Reconnect Tata FleetEdge
              </h2>
              <p className="text-[11px] text-slate-500">4 quick visual steps · ~1 min</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={15} />
          </button>
        </div>

        {/* Step tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
          {STEPS.map((s, i) => {
            const active = i === index;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(i)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : i < index
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {s.id}. {s.short}
              </button>
            );
          })}
        </div>

        {/* Single-step body (no scrolling needed) */}
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-12 sm:items-center">
          <div className="space-y-2.5 sm:col-span-6">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-600">
              Step {current.id} of {STEPS.length}
            </span>
            <h3 className="text-base font-bold leading-snug text-slate-900">{current.title}</h3>
            <p className="text-xs leading-relaxed text-slate-600">{current.description}</p>
            <p className={`rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${tipClass}`}>
              {current.tip}
            </p>
          </div>
          <div className="flex items-center justify-center rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 sm:col-span-6">
            <StepGraphic step={current.id} />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 disabled:cursor-default"
          >
            <ChevronLeft size={14} /> Back
          </button>
          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
            {index + 1} / {STEPS.length}
          </span>
          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              Done
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              Next <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

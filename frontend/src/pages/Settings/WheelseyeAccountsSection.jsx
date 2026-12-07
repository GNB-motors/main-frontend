import useApi from '../../hooks/useApi';
import { formatDateIST } from '../../utils/dateUtils';
import { timeAgo } from '../../utils/formatters';
import { fetchWheelseyeAccounts } from './wheelseyeAccountsApi.js';
import {
  linkedByText,
  wheelseyeAccountTitle,
  wheelseyeActionNote,
  wheelseyeBadge,
} from './wheelseyeAccountsModel.js';

const TONE = {
  ok: 'bg-emerald-100 text-emerald-700',
  warn: 'bg-amber-100 text-amber-700',
  crit: 'bg-red-100 text-red-700',
  grey: 'bg-slate-100 text-slate-600',
};

/**
 * WheelsEye accounts on the accounts settings page: every account of the org,
 * whoever linked it. Read-only: linking happens in the GNB Edge extension.
 */
export default function WheelseyeAccountsSection() {
  const { data, loading, error, refetch } = useApi((signal) => fetchWheelseyeAccounts(signal), []);
  const rows = data || [];

  return (
    <section className="mt-8" aria-labelledby="settings-wheelseye">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="settings-wheelseye" className="text-base font-bold text-slate-800">
          WheelsEye accounts{' '}
          {data ? (
            <span className="text-sm font-semibold text-slate-400">{rows.length}</span>
          ) : null}
        </h2>
      </div>
      {loading && !data ? (
        <p className="py-6 text-center text-sm text-slate-400">Loading…</p>
      ) : error && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          Couldn&apos;t load WheelsEye accounts.{' '}
          <button
            type="button"
            onClick={refetch}
            className="font-semibold text-slate-700 underline"
          >
            Try again
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center">
          <p className="text-sm font-semibold text-slate-500">No WheelsEye account connected</p>
          <p className="mt-1 text-xs text-slate-400">
            Open WheelsEye in Chrome with the GNB Edge extension on and sign in; it connects by
            itself
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const badge = wheelseyeBadge(row);
            const who = linkedByText(row);
            return (
              <div
                key={row.accountId}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${badge.tone === 'grey' ? 'opacity-60' : ''}`}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-bold text-slate-800">
                    {wheelseyeAccountTitle(row)}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${TONE[badge.tone]}`}
                  >
                    {badge.label}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                    WHEELSEYE
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-slate-400">{row.externalAccountId}</p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span>
                    {row.vehicleCount ?? 0} vehicle{row.vehicleCount === 1 ? '' : 's'}
                  </span>
                  <span title={row.lastDataAt ? formatDateIST(row.lastDataAt) : undefined}>
                    {row.lastDataAt
                      ? `Last data ${timeAgo(row.lastDataAt)}`
                      : 'Waiting for first data'}
                  </span>
                  {who ? <span>{who}</span> : null}
                </div>
                <p className="mt-2 text-xs text-slate-500">{wheelseyeActionNote(row)}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

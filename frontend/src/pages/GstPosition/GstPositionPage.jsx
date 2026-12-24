import { useCallback, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Calculator, FileText, Receipt } from 'lucide-react';
import PageShell from '@/components/ui/PageShell';
import SectionCard from '@/components/redesign/SectionCard';
import useApi from '@/hooks/useApi';
import useMutation from '@/hooks/useMutation';
import { formatINR, formatNum } from '@/utils/formatters';
import GstApi from './GstPositionService';
import {
  GTA_OPTIONS,
  GST_ESTIMATE_LABEL,
  cashToPayWords,
  defaultMonth,
  dueDateText,
  fyFromMonth,
  keepPer100Text,
  monthLabel,
  monthOptions,
  rowsSummary,
  sideLabel,
  untaxedText,
} from './gstPositionModel';

const SELECT_CLASS =
  'rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] px-2 py-1.5 text-[13px] text-[var(--rd-ink)]';

/** One number with the sentence that explains it, and the bills behind it. */
function NumberBlock({ label, value, why, sub, action, tone = 'info' }) {
  const toneColor =
    { good: 'var(--rd-good)', watch: 'var(--rd-watch)', bad: 'var(--rd-act)', info: 'var(--rd-ink)' }[
      tone
    ] || 'var(--rd-ink)';
  return (
    <div
      className="rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] p-3"
      data-testid={`gst-number-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
    >
      <p className="m-0 text-[12px] text-[var(--rd-ink-3)]">{label}</p>
      <p className="m-0 mt-1 text-[22px] leading-7 font-semibold" style={{ color: toneColor }}>
        {value}
      </p>
      {sub ? <p className="m-0 mt-1 text-[12px] text-[var(--rd-ink-2)]">{sub}</p> : null}
      {why ? <p className="m-0 mt-1 text-[12px] text-[var(--rd-ink-3)]">{why}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/**
 * The GST position for one month.
 *
 * Five numbers, each with the sentence that explains it and, where there are
 * bills behind it, a way to open them. Nothing on this page is a bare number.
 */
export default function GstPositionPage() {
  const [month, setMonth] = useState(defaultMonth());
  const [openSide, setOpenSide] = useState(null);

  const position = useApi((signal) => GstApi.position(month, signal), [month], {
    scopeKey: `gst:position:${month}`,
  });
  const settings = useApi((signal) => GstApi.settings(signal), [], { scopeKey: 'gst:settings' });
  const rows = useApi((signal) => GstApi.rows({ month, side: openSide }, signal), [month, openSide], {
    enabled: Boolean(openSide),
    scopeKey: `gst:rows:${month}:${openSide}`,
  });

  const { mutate: saveSettings } = useMutation((gtaOptions) => GstApi.saveSettings(gtaOptions));

  const data = position.data;
  const fy = data?.fy || fyFromMonth(month);
  const gtaOptions = useMemo(() => settings.data?.gtaOptions || [], [settings.data]);
  const currentOption = gtaOptions.find((entry) => entry.fy === fy)?.option || '';

  const onOptionChange = useCallback(
    async (option) => {
      const next = gtaOptions.filter((entry) => entry.fy !== fy).concat({ fy, option });
      try {
        await saveSettings(next);
        toast.success('Your GTA option is saved.');
        settings.refetch();
      } catch (error) {
        toast.error(error?.message || 'The GTA option could not be saved.');
      }
    },
    [fy, gtaOptions, saveSettings, settings],
  );

  const rowList = rows.data?.rows || [];

  const openRows = (side) => setOpenSide((current) => (current === side ? null : side));

  const billsButton = (side, count) => (
    <button
      type="button"
      className="rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] px-2.5 py-1 text-[12px] font-semibold text-[var(--rd-ink)] hover:underline"
      onClick={() => openRows(side)}
    >
      {count ? `See the ${count} ${sideLabel(side)}` : `See the ${sideLabel(side)}`}
    </button>
  );

  return (
    <PageShell
      title="GST position"
      subtitle={GST_ESTIMATE_LABEL}
      freshnessAt={data?.asOf}
      filters={
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[13px] text-[var(--rd-ink-2)]" htmlFor="gst-month">
            Month
          </label>
          <select
            id="gst-month"
            className={SELECT_CLASS}
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          >
            {monthOptions().map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      }
      footer={data ? `${monthLabel(data.month || month)} · ${data.fy || fy}` : null}
    >
      {position.error ? (
        <p className="text-[13px] text-[var(--rd-act-ink)]">
          {position.errorInfo?.message || 'The GST position could not be loaded. Try again.'}
        </p>
      ) : null}

      {position.loading && !data ? (
        <p className="text-[13px] text-[var(--rd-ink-2)]">Loading the position…</p>
      ) : null}

      {data ? (
        <div className="flex flex-col gap-4">
          <SectionCard
            icon={Receipt}
            tone="info"
            title={`Where you stand · ${monthLabel(data.month || month)}`}
            info={{ text: GST_ESTIMATE_LABEL }}
            meta={data.option ? `GTA ${data.option}` : null}
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <NumberBlock
                label="GST you charged"
                value={formatINR(data.output.gst)}
                sub={`from ${formatNum(data.output.bills)} sales bills · ${formatINR(
                  data.output.taxable,
                )} taxable`}
                action={billsButton('output', data.output.bills)}
              />
              <NumberBlock
                label="Credit you can claim"
                value={formatINR(data.credit.eligible)}
                sub={`from ${formatNum(data.credit.bills)} purchase bills`}
                why={
                  data.credit.ineligible
                    ? `${formatINR(data.credit.ineligible)} of it is not in GSTR-2B yet.`
                    : 'All of it is visible in GSTR-2B.'
                }
                action={billsButton('credit', data.credit.bills)}
              />
              <NumberBlock
                label={data.dueDate ? `Cash to pay by ${dueDateText(data.dueDate)}` : 'Cash to pay'}
                value={formatINR(data.cashToPay)}
                tone={data.cashToPay > 0 ? 'watch' : 'good'}
                why={cashToPayWords(data.cashToPay)}
              />
              <NumberBlock
                label="Credit carried forward"
                value={formatINR(data.carriedOut)}
                sub={`${formatINR(data.carriedIn)} came in from last month`}
                why="This stays with you and pays next month's GST."
              />
              <NumberBlock
                label="What you keep"
                value={`${formatINR(data.keepPer100, { decimals: 0 })} of every ₹100`}
                why={keepPer100Text(data.keepPer100, (n) => `₹${n}`)}
              />
            </div>
          </SectionCard>

          {openSide ? (
            <SectionCard
              icon={FileText}
              tone="info"
              title={`The ${sideLabel(openSide)} behind the number`}
              meta={rowsSummary(openSide, rowList)}
              action={
                <button
                  type="button"
                  className="rounded-[var(--rd-radius)] border border-[var(--rd-line)] px-2.5 py-1 text-[12px] font-semibold text-[var(--rd-ink)]"
                  onClick={() => setOpenSide(null)}
                >
                  Close
                </button>
              }
            >
              {rows.loading && !rowList.length ? (
                <p className="m-0 text-[13px] text-[var(--rd-ink-2)]">Loading the bills…</p>
              ) : null}
              {!rows.loading && !rowList.length ? (
                <p className="m-0 text-[13px] text-[var(--rd-ink-2)]">
                  {rowsSummary(openSide, rowList)}
                </p>
              ) : null}
              {rowList.length ? (
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--rd-line)] text-[12px] text-[var(--rd-ink-3)]">
                      <th className="py-1.5 pr-2 font-semibold">Bill</th>
                      <th className="py-1.5 pr-2 font-semibold">Party</th>
                      <th className="py-1.5 pr-2 text-right font-semibold">Taxable</th>
                      <th className="py-1.5 pr-2 text-right font-semibold">GST</th>
                      <th className="py-1.5 font-semibold">Why it is here</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rowList.map((row, index) => (
                      <tr key={`${row.ref}-${index}`} className="border-b border-[var(--rd-line)]">
                        <td className="py-1.5 pr-2">
                          <span className="font-semibold text-[var(--rd-ink)]">{row.ref}</span>
                          {row.date ? (
                            <span className="block text-[12px] text-[var(--rd-ink-3)]">{row.date}</span>
                          ) : null}
                        </td>
                        <td className="py-1.5 pr-2 text-[var(--rd-ink-2)]">{row.party || '—'}</td>
                        <td className="py-1.5 pr-2 text-right text-[var(--rd-ink-2)]">
                          {formatINR(row.taxable)}
                        </td>
                        <td className="py-1.5 pr-2 text-right font-semibold text-[var(--rd-ink)]">
                          {formatINR(row.gst)}
                        </td>
                        <td className="py-1.5 text-[var(--rd-ink-3)]">{row.why || 'From the bill'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </SectionCard>
          ) : null}

          {data.whatIf5 && (data.whatIf5.yourGstAt5 || data.whatIf5.netDifference) ? (
            <SectionCard
              icon={Calculator}
              tone="info"
              title="What if you had charged 5 %?"
              meta="The other GTA option"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <NumberBlock
                  label="GST at 5 %"
                  value={formatINR(data.whatIf5.yourGstAt5)}
                  why="What your sales would have carried under the 5 % option."
                />
                <NumberBlock
                  label="Credit you would lose"
                  value={formatINR(data.whatIf5.creditLost)}
                  tone="watch"
                  why="Input credit is not available under this option."
                />
                <NumberBlock
                  label="Net difference"
                  value={formatINR(data.whatIf5.netDifference)}
                  tone={data.whatIf5.netDifference > 0 ? 'watch' : 'good'}
                  why={data.whatIf5.why || 'Compared with the option you are on now.'}
                />
              </div>
            </SectionCard>
          ) : null}

          <SectionCard icon={FileText} tone="info" title="Still open">
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-[var(--rd-ink-2)]">
              <li>{untaxedText(data.untaxedBills)}</li>
              {(data.notes || []).map((note, index) => (
                <li key={`note-${index}`}>{note}</li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard icon={Calculator} tone="info" title="Your GTA option">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[13px] text-[var(--rd-ink-2)]" htmlFor="gst-gta">
                For {fy}
              </label>
              <select
                id="gst-gta"
                className={SELECT_CLASS}
                value={currentOption}
                onChange={(event) => onOptionChange(event.target.value)}
              >
                <option value="">Not chosen yet</option>
                {GTA_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-2 mb-0 text-[12px] text-[var(--rd-ink-3)]">
              GTA decides the rate you charge and whether input tax credit is available. Diesel bought
              for the truck is outside GST and never gives credit.
            </p>
          </SectionCard>
        </div>
      ) : null}
    </PageShell>
  );
}

import SlideOver from '@/components/cluster/SlideOver';

const TYPE_WORDS = {
  RUNG: 'Rung sent',
  ACT: 'Acted',
  STATE: 'State changed',
};

const CHANNEL_WORDS = {
  OWNER: 'Owner',
  MANAGER: 'Managers',
  SMS: 'SMS',
  PUSH: 'Push',
  IN_APP: 'In the app',
  EMAIL: 'Email',
};

const whenOf = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * What already happened to one paper: which rung went to whom, and when.
 * A paper that is still open has a history — that is what makes the board
 * trustworthy.
 */
export default function PaperHistoryDrawer({ paper, events, loading, error, onClose }) {
  const open = Boolean(paper);
  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={paper ? `${paper.number || 'Paper'} · history` : 'History'}
      subtitle={paper?.vehicleReg ? `Truck ${paper.vehicleReg}` : ''}
    >
      {loading ? <p className="text-[13px] text-[var(--rd-ink-2)]">Loading the history…</p> : null}
      {error ? <p className="text-[13px] text-[var(--rd-act-ink)]">{error.message}</p> : null}
      {!loading && !error && !(events || []).length ? (
        <p className="text-[13px] text-[var(--rd-ink-2)]">
          Nothing has happened to this paper yet — nobody has been warned and nothing has been done.
        </p>
      ) : null}
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {(events || []).map((event, index) => (
          <li
            key={`${event.at}-${index}`}
            className="rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--rd-ink)]">
                {TYPE_WORDS[event.type] || event.type || 'Event'}
                {event.rung ? ` · rung ${event.rung}` : ''}
              </span>
              <span className="text-[12px] text-[var(--rd-ink-3)]">{whenOf(event.at)}</span>
            </div>
            {event.text ? (
              <p className="mt-1 mb-0 text-[13px] text-[var(--rd-ink-2)]">{event.text}</p>
            ) : null}
            {event.channel ? (
              <p className="mt-1 mb-0 text-[12px] text-[var(--rd-ink-3)]">
                Sent to {CHANNEL_WORDS[event.channel] || event.channel}
                {event.to ? ` · ${event.to}` : ''}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </SlideOver>
  );
}

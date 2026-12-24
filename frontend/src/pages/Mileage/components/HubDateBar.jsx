import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { HUB_DATE_PRESETS, rangeLabel } from '../mileageDates';
import SegmentedChips from './SegmentedChips';

export default function HubDateBar({ preset, range, onPreset, onRange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({ from: range.from, to: range.to });
  const valid = Boolean(draft.from && draft.to && draft.from <= draft.to);

  const openChange = (next) => {
    if (next) setDraft({ from: range.from, to: range.to });
    setOpen(next);
  };

  const apply = (event) => {
    event.preventDefault();
    if (!valid) return;
    onRange(draft);
    setOpen(false);
  };

  return (
    <section className="mhub-datebar" aria-label="Dates">
      <span className="mhub-datebar-label">Dates</span>
      <SegmentedChips
        ariaLabel="Quick dates"
        options={HUB_DATE_PRESETS}
        value={preset}
        onChange={(key) => {
          setOpen(false);
          onPreset(key);
        }}
      >
        <Popover open={open} onOpenChange={openChange}>
          <PopoverTrigger className="mhub-seg-chip mhub-date-trigger" aria-pressed={!preset}>
            <CalendarDays size={15} aria-hidden="true" />
            Pick dates
          </PopoverTrigger>
          <PopoverContent
            align="end"
            collisionPadding={8}
            className="mhub-date-popover"
            aria-label="Pick dates"
          >
            <form className="mhub-custom" onSubmit={apply}>
              <div className="mhub-custom-dates">
                <label className="mhub-field">
                  <span>From date</span>
                  <input
                    type="date"
                    aria-label="From date"
                    required
                    value={draft.from}
                    onChange={(event) => setDraft({ ...draft, from: event.target.value })}
                  />
                </label>
                <label className="mhub-field">
                  <span>To date</span>
                  <input
                    type="date"
                    aria-label="To date"
                    required
                    value={draft.to}
                    onChange={(event) => setDraft({ ...draft, to: event.target.value })}
                  />
                </label>
              </div>
              {draft.from && draft.to && !valid && (
                <p className="mhub-custom-problem" role="alert">
                  Start date must be on or before the end date.
                </p>
              )}
              <div className="mhub-custom-actions">
                <button type="button" className="pshell-btn" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="pshell-btn pshell-btn--primary" disabled={!valid}>
                  Apply
                </button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
      </SegmentedChips>
      <span className="mhub-range">
        <b>{rangeLabel(range)}</b>
      </span>
    </section>
  );
}

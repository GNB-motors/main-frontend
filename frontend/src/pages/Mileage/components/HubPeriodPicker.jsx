import { useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronLeft } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import EventRangeCalendar from '../../../components/EventRange/EventRangeCalendar';
import { HUB_DATE_PRESETS, rangeLabel } from '../mileageDates';
import './mileageToolbar.css';

/**
 * The period of the whole page in one dropdown: a quick period, or two days
 * picked on the calendar. Every figure here is a day total, so there are no
 * hours to choose.
 */
export default function HubPeriodPicker({ preset, range, maxDays, onPreset, onRange }) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const quick = HUB_DATE_PRESETS.find((option) => option.key === preset);
  const dates = rangeLabel(range);

  const openChange = (next) => {
    setOpen(next);
    if (next) setPicking(false);
  };

  return (
    <div className="mhub-field mtool-period">
      <span aria-hidden="true">Period</span>
      <Popover open={open} onOpenChange={openChange}>
        <PopoverTrigger
          className="mtool-btn"
          aria-label={`Period: ${quick ? `${quick.label}, ` : ''}${dates}`}
        >
          <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
          {quick ? <b>{quick.label}</b> : null}
          <span>{dates}</span>
          <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          collisionPadding={8}
          className="er-pop mtool-pop w-auto p-0"
          aria-label="Pick a period"
        >
          {picking ? (
            <div>
              <button type="button" className="mtool-back" onClick={() => setPicking(false)}>
                <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                Quick periods
              </button>
              <EventRangeCalendar
                value={range}
                withTimes={false}
                maxDays={maxDays}
                onCancel={() => setOpen(false)}
                onApply={(next) => {
                  setOpen(false);
                  onRange(next);
                }}
              />
            </div>
          ) : (
            <div className="mtool-list" role="listbox" aria-label="Quick periods">
              {HUB_DATE_PRESETS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="option"
                  aria-selected={option.key === preset}
                  className="mtool-opt"
                  onClick={() => {
                    setOpen(false);
                    onPreset(option.key);
                  }}
                >
                  <span>{option.label}</span>
                  {option.key === preset ? (
                    <Check size={16} strokeWidth={2} aria-hidden="true" />
                  ) : null}
                </button>
              ))}
              <button
                type="button"
                role="option"
                aria-selected={!quick}
                className="mtool-opt mtool-opt--last"
                onClick={() => setPicking(true)}
              >
                <span>Pick dates…</span>
                {quick ? null : <Check size={16} strokeWidth={2} aria-hidden="true" />}
              </button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}

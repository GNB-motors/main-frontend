import { useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronLeft } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import EventRangeCalendar from '../../components/EventRange/EventRangeCalendar';
import { RANGE_PRESETS, rangeLabel } from './tripRange';

/**
 * The Trip list's period dropdown: preset periods, or a custom from–to with an
 * optional hour, picked on the shared calendar of the event pages.
 */
export default function TripRangePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('presets');
  const [boundary, setBoundary] = useState(undefined);
  const triggerRef = useRef(null);

  const openChange = (next) => {
    setOpen(next);
    if (next) {
      setBoundary(triggerRef.current?.closest('.atx-page') || undefined);
      setView(value.range === 'custom' ? 'custom' : 'presets');
    }
  };

  const pick = (next) => {
    onChange(next);
    setOpen(false);
  };

  const filtered = value.range !== 'all';

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger
        ref={triggerRef}
        className={`atx-range-trigger${filtered ? ' atx-range-trigger--on' : ''}`}
        aria-label={`Trips in: ${rangeLabel(value)}`}
      >
        <CalendarDays size={16} strokeWidth={2} aria-hidden="true" />
        <span>{rangeLabel(value)}</span>
        <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className="atx-range-chev" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionBoundary={boundary}
        collisionPadding={8}
        collisionAvoidance={{ side: 'flip', align: 'shift' }}
        className="atx-scope atx-range-pop w-auto p-0"
      >
        {view === 'presets' ? (
          <div className="atx-range-list" role="listbox" aria-label="Date range">
            {RANGE_PRESETS.map((p) => {
              const active = value.range === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className="atx-range-opt"
                  onClick={() => pick({ range: p.key })}
                >
                  <span>{p.label}</span>
                  {active ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : null}
                </button>
              );
            })}
            <div className="atx-range-sep" role="presentation" />
            <button
              type="button"
              role="option"
              aria-selected={value.range === 'custom'}
              className="atx-range-opt"
              onClick={() => setView('custom')}
            >
              <span>Pick dates or hours…</span>
              {value.range === 'custom' ? (
                <Check size={15} strokeWidth={2.5} aria-hidden="true" />
              ) : null}
            </button>
          </div>
        ) : (
          <div className="atx-range-custom">
            <button type="button" className="atx-range-back" onClick={() => setView('presets')}>
              <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
              Presets
            </button>
            <EventRangeCalendar
              value={value.range === 'custom' ? value : null}
              onCancel={() => setOpen(false)}
              onApply={(range) => pick({ range: 'custom', ...range })}
            />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

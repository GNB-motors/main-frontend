import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import EventRangeCalendar from './EventRangeCalendar';
import './EventRange.css';

/**
 * The button that opens the shared date and time picker of the event pages
 * (idling, route replay, live trail). Pages with day totals keep plain dates.
 */
export default function EventRangePicker({
  value,
  onChange,
  maxDays,
  label = 'Pick dates',
  className = 'er-trigger',
  align = 'end',
  ...buttonProps
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={className} {...buttonProps}>
        <CalendarDays size={14} aria-hidden="true" />
        {label}
      </PopoverTrigger>
      <PopoverContent align={align} collisionPadding={8} className="er-pop w-auto p-0">
        {open ? (
          <EventRangeCalendar
            value={value}
            maxDays={maxDays}
            onCancel={() => setOpen(false)}
            onApply={(range) => {
              setOpen(false);
              onChange(range);
            }}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

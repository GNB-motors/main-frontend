import { useState } from 'react';
import { CalendarClock, ChevronDown, Plus, Route } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const CHOICES = [
  {
    kind: 'plan',
    label: 'Schedule trip',
    hint: 'A trip that will start later',
    icon: CalendarClock,
  },
  {
    kind: 'manual',
    label: 'Add missed trip',
    hint: 'A trip that happened and is not in the list',
    icon: Route,
  },
];

/** One button for the two ways to add a trip. */
export default function AddTripMenu({ onChoose }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="atx-btn atx-btn--primary atx-btn--sm">
        <Plus size={15} aria-hidden="true" />
        Add trip
        <ChevronDown size={14} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="end" className="atx-scope atx-add-menu w-auto gap-0 p-1">
        {CHOICES.map((choice) => {
          const Icon = choice.icon;
          return (
            <button
              key={choice.kind}
              type="button"
              className="atx-add-item"
              onClick={() => {
                setOpen(false);
                onChoose(choice.kind);
              }}
            >
              <Icon size={16} aria-hidden="true" />
              <span>
                {choice.label}
                <small>{choice.hint}</small>
              </span>
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

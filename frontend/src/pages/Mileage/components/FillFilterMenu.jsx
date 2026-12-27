import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import './mileageToolbar.css';

const FUELS = [
  { value: '', label: 'All fuels' },
  { value: 'DIESEL', label: 'Diesel' },
];

/** The filters a viewer seldom needs, behind one button that names what is on. */
export default function FillFilterMenu({ fuelType, onFuelChange }) {
  const [open, setOpen] = useState(false);
  const value = fuelType || '';
  const active = FUELS.find((fuel) => fuel.value && fuel.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={`mtool-btn${active ? ' mtool-btn--on' : ''}`}>
        <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
        {active ? `Filters: ${active.label}` : 'Filters'}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className="mtool-pop w-auto p-0"
        aria-label="More filters"
      >
        <fieldset className="mtool-list">
          <legend>Fuel</legend>
          {FUELS.map((fuel) => (
            <label key={fuel.label} className="mtool-opt">
              <span>{fuel.label}</span>
              <input
                type="radio"
                name="fill-fuel"
                aria-label={fuel.label}
                checked={fuel.value === value}
                onChange={() => {
                  onFuelChange(fuel.value);
                  setOpen(false);
                }}
              />
            </label>
          ))}
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}

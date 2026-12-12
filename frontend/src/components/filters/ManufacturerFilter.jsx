import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import { ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useEffect, useId, useState } from 'react';
import { getManufacturerCatalog } from '../../services/manufacturerService';
import './ManufacturerFilter.css';
export default function ManufacturerFilter({
  value = '',
  onChange,
  fleetMakes = null,
  fleetLoading = false,
  fleetError = false,
  onRetryFleet,
  allowAll = true,
  checklist = false,
}) {
  const id = useId();
  const [options, setOptions] = useState([]);
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState('loading');
    getManufacturerCatalog()
      .then((rows) => {
        if (active) {
          setOptions(rows);
          setState('ready');
        }
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const scoped = fleetMakes !== null;
  const makes = scoped
    ? fleetMakes.map((make) => ({
        value: make,
        label: options.find((item) => item.value === make)?.label ?? make,
      }))
    : options;
  const items = [
    ...(allowAll ? [{ value: null, label: 'All manufacturers' }] : []),
    ...(!scoped && value && !options.some((item) => item.value === value)
      ? [{ value, label: value === 'UNKNOWN' ? 'Unclassified (current filter)' : value }]
      : []),
    ...makes,
  ];
  const selected = value ? value.split(',') : [];
  const selectedLabel =
    selected.length > 1
      ? `${selected.length} manufacturers selected`
      : makes.find((item) => item.value === selected[0])?.label || 'All manufacturers';
  const [draft, setDraft] = useState([]);
  const [open, setOpen] = useState(false);
  const loading = scoped ? fleetLoading : state === 'loading';
  const error = scoped ? fleetError : state === 'error';
  const retry = scoped ? onRetryFleet : () => setAttempt((n) => n + 1);
  return (
    <div className="manufacturer-filter">
      <label htmlFor={id}>Manufacturer</label>
      {checklist ? (
        <Popover
          open={open}
          onOpenChange={(next) => {
            if (next) setDraft(selected);
            setOpen(next);
          }}
        >
          <PopoverTrigger
            id={id}
            className="manufacturer-filter-trigger manufacturer-checklist-trigger"
            aria-busy={loading}
          >
            <span>{selectedLabel}</span>
            <ChevronDown size={15} aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent align="end" collisionPadding={8} aria-label="Select manufacturers">
            <fieldset className="manufacturer-checklist">
              <legend className="sr-only">Manufacturers</legend>
              {makes.map(({ value: make, label }) => (
                <label key={make}>
                  <input
                    type="checkbox"
                    aria-label={label}
                    checked={draft.includes(make)}
                    onChange={(event) =>
                      setDraft(
                        event.target.checked
                          ? [...draft, make]
                          : draft.filter((item) => item !== make),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="manufacturer-checklist-actions">
              <button type="button" className="pshell-btn" onClick={() => setDraft([])}>
                Clear
              </button>
              <button
                type="button"
                className="pshell-btn pshell-btn--primary"
                onClick={() => {
                  onChange(
                    makes
                      .filter((make) => draft.includes(make.value))
                      .map((make) => make.value)
                      .join(','),
                  );
                  setOpen(false);
                }}
              >
                Apply
              </button>
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <SearchableSelect
          value={value || null}
          onValueChange={(next) => onChange(next || '')}
          id={id}
          className="manufacturer-filter-trigger"
          aria-busy={loading}
          placeholder="All manufacturers"
        >
          {items.map((item) => (
            <option key={item.value ?? 'all'} value={item.value}>
              {item.label}
            </option>
          ))}
        </SearchableSelect>
      )}
      {loading ? <small role="status">Loading manufacturers…</small> : null}
      {error ? (
        <small role="status">
          Could not load manufacturers.{' '}
          <button type="button" onClick={retry}>
            Retry
          </button>
        </small>
      ) : null}
    </div>
  );
}

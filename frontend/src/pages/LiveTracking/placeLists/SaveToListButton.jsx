import { useMemo, useState } from 'react';
import { Bookmark } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import SaveToListPanel from './SaveToListPanel.jsx';
import { itemFromPlace, listsContaining } from './placeListsModel.js';
import './placeLists.css';

/**
 * SaveToListButton — put a place into one of the org's lists.
 *
 * The button says "Save" and is filled when the place is in any list already.
 * The box opens on top of the page, not inside the panel: the panel cuts off
 * everything that is wider than itself.
 */
export default function SaveToListButton({ place, placeLists }) {
  const [open, setOpen] = useState(false);
  const item = useMemo(() => itemFromPlace(place), [place]);
  const saved = useMemo(
    () => listsContaining(placeLists?.lists, item).length > 0,
    [placeLists?.lists, item],
  );
  if (!item) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={`pd-action pl-save__button${saved ? ' is-saved' : ''}`}>
        <Bookmark size={14} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
        Save
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        collisionPadding={8}
        className="pl-save__pop"
        positionerClassName="pl-save__positioner"
        aria-label="Save to a list"
      >
        <SaveToListPanel place={place} placeLists={placeLists} />
      </PopoverContent>
    </Popover>
  );
}

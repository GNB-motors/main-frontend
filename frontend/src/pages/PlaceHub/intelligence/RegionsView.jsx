import { createElement, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Layers } from 'lucide-react';
import useApi from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import EnterprisePagination from '../../../components/ui/EnterprisePagination';
import PlaceIntelligenceService from './PlaceIntelligenceService';
import PanelLoading from './PanelLoading';
import EmptyPanel from './EmptyPanel';
import SavedToast from './SavedToast.jsx';
import RegionTable from './RegionTable.jsx';
import DropAreaTable from './DropAreaTable.jsx';
import RegionReviewDialog from './RegionReviewDialog.jsx';
import { messageOf } from './model/requestOutcome.js';
import './regions.css';

const PAGE_SIZE = 25;

// Groups the system joined by itself are checked again every night; a person
// can still keep or split them. Drop areas are the areas drops are named after.
const TABS = [
  {
    key: 'PROPOSED',
    label: 'To review',
    params: { status: 'PROPOSED' },
    canAnswer: true,
    about:
      'Stop points that may be one place, like the gate, weighbridge and loading bay of a plant. Nothing changes until you answer.',
    empty: 'Nothing to review. New groups appear when stop points lie close together.',
  },
  {
    key: 'SYSTEM',
    label: 'Joined by the system',
    params: { status: 'CONFIRMED', decidedBy: 'SYSTEM' },
    canAnswer: true,
    about:
      'These already count as one place. Open one when its trips look wrong and split it again.',
    empty: 'The system has not joined any stop points.',
  },
  {
    key: 'CONFIRMED',
    label: 'Joined by you',
    params: { status: 'CONFIRMED', decidedBy: 'MANAGER' },
    about: 'You said these are one place. Open one to take the answer back.',
    empty: 'You have not joined any stop points yet.',
  },
  {
    key: 'REJECTED',
    label: 'Kept separate',
    params: { status: 'REJECTED' },
    about: 'You said these are separate places. Open one to take the answer back.',
    empty: 'You have not kept any group separate yet.',
  },
  {
    key: 'ZONES',
    label: 'Drop areas',
    params: { kind: 'ZONE', status: 'PROPOSED' },
    zones: true,
    about: 'Areas with many drops. Drops there are named after them. Nothing to answer here.',
    empty: 'No drop areas yet.',
  },
];
const SAVED = {
  CONFIRM: 'Saved: one place',
  REJECT: 'Saved: separate places',
  REOPEN: 'Answer taken back',
};

/**
 * Joined places: stop points that are really one place. Each row can be looked
 * at on a map before it is answered, and every answer can be taken back.
 */
export default function RegionsView({ version, onChanged }) {
  const [status, setStatus] = useState('PROPOSED');
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState(null);
  const tab = TABS.find((t) => t.key === status);
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      PlaceIntelligenceService.listRegions({ ...tab.params, page, limit: PAGE_SIZE }, { signal }),
    [status, page, version],
    // Rows of another tab or page are never shown under this one's name.
    { scopeKey: `${status}:${page}` },
  );
  const decideM = useMutation(PlaceIntelligenceService.decideRegion);

  const pickTab = (key) => {
    setStatus(key);
    setPage(1);
    setOpened(null);
  };

  const decide = async (region, decision) => {
    try {
      await decideM.mutate({ id: region._id, decision });
      setOpened(null);
      if (decision === 'REOPEN') toast.success(SAVED.REOPEN);
      else
        toast.success(
          createElement(SavedToast, {
            text: SAVED[decision],
            onUndo: () => decide(region, 'REOPEN'),
          }),
          { autoClose: 10000 },
        );
      refetch();
      onChanged?.();
    } catch (e) {
      toast.error(messageOf(e, 'Could not save the answer. Try again.'));
    }
  };

  const items = data?.items || (loading ? null : []);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // The last row of the last page was answered: go back to a page that exists.
  useEffect(() => {
    if (data && page > totalPages) setPage(totalPages);
  }, [data, page, totalPages]);

  return (
    <div>
      <div className="pi-filters" role="tablist" aria-label="Joined places">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={status === t.key}
            className={status === t.key ? 'is-active' : ''}
            onClick={() => pickTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="pi-region-about">{tab.about}</p>

      {error ? (
        <EmptyPanel
          title="Could not load the joined places"
          hint={messageOf(error, 'Try again in a minute.')}
        />
      ) : !items ? (
        <PanelLoading />
      ) : !items.length ? (
        <EmptyPanel Icon={Layers} title="Nothing here" hint={tab.empty} />
      ) : (
        <>
          {tab.zones ? (
            <DropAreaTable items={items} />
          ) : (
            <RegionTable
              items={items}
              action={status === 'PROPOSED' ? 'Review' : 'Open'}
              onOpen={setOpened}
            />
          )}
          {totalPages > 1 ? (
            <EnterprisePagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}

      {opened ? (
        <RegionReviewDialog
          key={opened._id}
          region={opened}
          canAnswer={Boolean(tab.canAnswer)}
          busy={decideM.loading}
          onDecide={(decision) => decide(opened, decision)}
          onClose={() => setOpened(null)}
        />
      ) : null}
    </div>
  );
}

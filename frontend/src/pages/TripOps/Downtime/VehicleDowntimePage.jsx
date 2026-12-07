import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsPage from '../shared/OpsPage';
import OpsScopePill from '../shared/OpsScopePill';
import OpsTabs from '../shared/OpsTabs';
import useUrlTab from '../shared/useUrlTab';
import DowntimeStats from './DowntimeStats';
import DowntimeBoard from './DowntimeBoard';
import DowntimeHistory from './DowntimeHistory';
import DowntimeStatsTab from './DowntimeStatsTab';
import EpisodeDrawer from './EpisodeDrawer';
import OpenEpisodeDialog from './OpenEpisodeDialog';
import useNow from './useNow';
import '../shared/tripOps.css';
import './downtime.css';

const TABS = [
  { id: 'board', label: 'Board' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Repair times' },
];

/**
 * Vehicle Downtime (Fleet › Trip Operations, handoff doc §3.4, decision A8):
 * which truck is down, why, at which workshop, for how long, what it waits
 * for, and the business lost so far — ticking live from each episode's own
 * start. A truck's history is also on its vehicle page (Downtime tab).
 *
 * `?episode=<id>` opens that episode's drawer (the vehicle page links here).
 */
export default function VehicleDowntimePage() {
  const now = useNow(60000);
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useUrlTab(TABS.map((t) => t.id));
  const [boardSearch, setBoardSearch] = useState('');
  const [dialog, setDialog] = useState(() => {
    const id = searchParams.get('episode');
    return id ? { kind: 'episode', id, fallback: null } : null;
  });
  const board = useApi((signal) => TripOpsService.openDowntime({}, signal), [], {
    scopeKey: 'downtime-open',
  });

  const openEpisode = (id, fallback = null) => setDialog({ kind: 'episode', id, fallback });
  const closeDialog = () => {
    setDialog(null);
    if (searchParams.get('episode')) {
      const next = new URLSearchParams(searchParams);
      next.delete('episode');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <OpsPage
      title="Vehicle downtime"
      pill={<OpsScopePill />}
      count={board.data ? `${board.data.items?.length ?? 0} down` : null}
      subtitle="Which trucks are off the road, why, where, for how long, and what they are waiting for."
    >
      <DowntimeStats
        items={board.data?.items}
        loading={board.loading}
        error={board.error}
        now={now}
      />
      <div className="dtx-viewbar">
        <OpsTabs tabs={TABS} active={tab} onChange={setTab} label="Downtime views" />
        <div className="dtx-view-actions">
          {tab === 'board' ? (
            <label className="dtx-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                className="tops-input"
                aria-label="Search open episodes"
                placeholder="Search open episodes"
                value={boardSearch}
                onChange={(event) => setBoardSearch(event.target.value)}
              />
            </label>
          ) : null}
          <button
            type="button"
            className="tops-btn tops-btn--primary"
            onClick={() => setDialog({ kind: 'open' })}
          >
            Open an episode
          </button>
        </div>
      </div>
      {tab === 'board' ? (
        <DowntimeBoard
          data={board.data}
          loading={board.loading}
          error={board.error}
          refetch={board.refetch}
          now={now}
          search={boardSearch}
          onOpen={(id) => openEpisode(id, board.data?.items?.find((e) => e._id === id) || null)}
        />
      ) : null}
      {tab === 'history' ? (
        <DowntimeHistory now={now} onOpen={(episode) => openEpisode(episode._id, episode)} />
      ) : null}
      {tab === 'stats' ? <DowntimeStatsTab /> : null}

      <OpenEpisodeDialog
        open={dialog?.kind === 'open'}
        onClose={closeDialog}
        onOpened={(episode) => {
          board.refetch();
          if (episode?._id) openEpisode(episode._id, episode);
          else setDialog(null);
        }}
      />
      <EpisodeDrawer
        episodeId={dialog?.kind === 'episode' ? dialog.id : null}
        fallback={dialog?.kind === 'episode' ? dialog.fallback : null}
        now={now}
        onClose={closeDialog}
        onChanged={board.refetch}
      />
    </OpsPage>
  );
}

import OpsStat from '../shared/OpsStat';
import { isNotFound } from '../shared/opsErrors';
import { boardStats } from './downtimeModel';

/**
 * The four figures above the board. Until the open list has loaded every
 * figure is `—` with the reason, never a made-up 0 (skill §6.4).
 */
export default function DowntimeStats({ items, loading, error, now }) {
  const ready = Array.isArray(items) && !error;
  const stats = ready ? boardStats(items, now) : null;
  const pending = loading
    ? 'Loading the board…'
    : isNotFound(error)
      ? 'Not available on the server yet'
      : 'The board did not load';
  return (
    <div className="tops-stats" style={{ '--tops-cols': 4 }}>
      <OpsStat
        label="Trucks down now"
        figure={stats ? String(stats.down) : '—'}
        unknown={!stats}
        qualifier={stats ? 'open episodes' : null}
        note={stats ? 'Breakdowns, workshop visits and planned services still open.' : pending}
      />
      <OpsStat
        label="Longest down"
        figure={stats?.longest ? stats.longest.text : '—'}
        unknown={!stats?.longest}
        note={
          stats?.longest
            ? `${stats.longest.reg || 'Truck not named'} · counted from when it went down`
            : stats
              ? 'No truck is down right now.'
              : pending
        }
      />
      <OpsStat
        label="Waiting"
        figure={stats ? String(stats.waitingParts + stats.waitingOther) : '—'}
        unknown={!stats}
        qualifier={stats ? `${stats.waitingParts} for parts` : null}
        note={
          stats
            ? `${stats.waitingOther} waiting for something else (mechanic, approval, payment…)`
            : pending
        }
      />
      <OpsStat
        label="Overdue"
        figure={stats ? String(stats.overdue) : '—'}
        unknown={!stats}
        bad={Boolean(stats?.overdue)}
        note={
          stats
            ? 'Past the workshop’s promise, or past this org’s usual time for the repair.'
            : pending
        }
      />
    </div>
  );
}

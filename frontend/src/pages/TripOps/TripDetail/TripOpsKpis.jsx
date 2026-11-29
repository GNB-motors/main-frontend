import { Skeleton } from '@/components/ui/skeleton';
import './tripDetail.css';

/** The KPI strip inside the trip header card (skill §6.5): each tile opens its tab. */
export default function TripOpsKpis({ tiles, onGoTab }) {
  if (!tiles.length) return null;
  return (
    <div className="tdx-kpis" style={{ '--tdx-tiles': tiles.length }}>
      {tiles.map((tile) => {
        const cls = [
          tile.unknown && 'is-unknown',
          tile.estimated && 'is-estimated',
          tile.bad && 'is-bad',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={tile.id}
            type="button"
            onClick={() => onGoTab(tile.tab)}
            aria-label={`${tile.label}: ${tile.loading ? 'loading' : tile.value}. ${tile.note || ''}`}
          >
            <span>{tile.label}</span>
            {tile.loading ? (
              <Skeleton style={{ width: '60%', height: 24 }} />
            ) : (
              <strong className={cls || undefined}>{tile.value}</strong>
            )}
            <i />
            <small>{tile.note}</small>
          </button>
        );
      })}
    </div>
  );
}

import { ArrowUpRight, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { humanDateTime } from '../Mileage/mileageDates';
import CrossingFact from './CrossingFact';
import PlazaName from './PlazaName';
import {
  NOT_KNOWN,
  amountNote,
  classFacts,
  crossingKey,
  driverSourceText,
  evidenceText,
  sameTripCrossings,
} from './tollCrossingFacts';
import { inr } from './tollsView';
import './CrossingDrawer.css';

/**
 * One toll crossing: what it cost or why that is not known, how we know the
 * truck passed, and the other tolls of the same trip.
 */
export default function CrossingDrawer({ row, rows, onOpen, onClose }) {
  const priced = Number.isFinite(row?.amountInr);
  const tollClass = classFacts(row?.tollClass);
  const place = row?.plazaPlace;
  const others = row ? sameTripCrossings(rows, row) : [];
  const booth = row?.booth;

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="tcd-sheet w-full !max-w-[440px] gap-0 p-0">
        <SheetHeader className="shrink-0 items-start gap-3">
          <div className="min-w-0 flex flex-col gap-1.5">
            <SheetTitle>{row?.truck || '—'}</SheetTitle>
            <SheetDescription className="tcd-note">
              Toll crossing · {row ? humanDateTime(row.crossedAt) : '—'} IST
            </SheetDescription>
          </div>
          <SheetClose className="tcd-btn tcd-btn--icon" aria-label="Close">
            <X size={16} />
          </SheetClose>
        </SheetHeader>

        {row && (
          <div className="tcd">
            <section className={`tcd-amount${priced ? '' : ' tcd-amount--unknown'}`}>
              <span className="tcd-label">
                {row.reconciled ? 'Crossing estimate, replaced by a bill' : 'Crossing estimate'}
              </span>
              <strong>{priced ? inr(row.amountInr) : NOT_KNOWN}</strong>
              <span className="tcd-note">{amountNote(row)}</span>
            </section>

            <section className="tcd-box">
              <h3>Crossing</h3>
              <dl>
                <CrossingFact
                  label="Toll plaza"
                  note={
                    [place?.nhNo ? `NH ${place.nhNo}` : null, place?.state]
                      .filter(Boolean)
                      .join(' · ') || null
                  }
                >
                  <PlazaName
                    name={row.plaza}
                    named={row.plazaNamed}
                    lat={booth?.lat}
                    lng={booth?.lng}
                  />
                </CrossingFact>
                <CrossingFact
                  label="Direction"
                  note={
                    row.direction === 'UNKNOWN'
                      ? 'Onward or return is decided with the fare, and this one has none'
                      : null
                  }
                >
                  {row.directionText}
                </CrossingFact>
                <CrossingFact label="How we know">{evidenceText(row.matchMethod)}</CrossingFact>
              </dl>
            </section>

            <section className="tcd-box">
              <h3>Truck and driver</h3>
              <dl>
                <CrossingFact label="Toll class" note={tollClass.basis}>
                  {tollClass.label}
                </CrossingFact>
                <CrossingFact label="Driver" note={driverSourceText(row.driverSource)}>
                  {row.driver}
                </CrossingFact>
              </dl>
            </section>

            <div className="tcd-links">
              {row.tripId && (
                <Link className="tcd-btn" to={`/auto-trips/${row.tripId}`}>
                  Open trip <ArrowUpRight size={14} aria-hidden />
                </Link>
              )}
              {booth && (
                <a
                  className="tcd-btn"
                  href={`https://www.google.com/maps?q=${booth.lat},${booth.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in map <ArrowUpRight size={14} aria-hidden />
                </a>
              )}
            </div>

            {others.length > 0 && (
              <section className="tcd-box">
                <h3>Other tolls on this trip · {others.length}</h3>
                <ul className="tcd-others">
                  {others.map((other) => (
                    <li key={crossingKey(other)}>
                      <button type="button" onClick={() => onOpen(other)}>
                        <span>
                          <PlazaName name={other.plaza} named={other.plazaNamed} />
                          <span className="tcd-note">{humanDateTime(other.crossedAt)}</span>
                        </span>
                        <span className={Number.isFinite(other.amountInr) ? '' : 'tcd-unknown'}>
                          {Number.isFinite(other.amountInr) ? inr(other.amountInr) : NOT_KNOWN}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

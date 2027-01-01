import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Truck } from 'lucide-react';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { idleTrend } from '@/components/operationalCharts/chartData';
import { inr, num } from '@/utils/formatMoney';
import { formatDuration, formatIst } from '@/utils/redesign/format';
import PlacePreviewMap from '../PlaceHub/map/PlacePreviewMap.jsx';
import PlaceLabel from '@/components/ui/PlaceLabel';
import { ReportFooter, ReportKpis } from '../Reports/reports/ReportFrame';
import { presetRange } from '../Mileage/mileageDates';
import { coordsLabel, hoursLabel } from '../PlaceHub/model/placeLabels';
import { resolvePlace } from '../../services/PlaceService';
import useIdlingData from './useIdlingData.js';
import keyOnNote from './keyOnNote.js';
import { coordKeyFor, spotMeasured, truckTimes, trucksOfSpot } from './idlingSpotRows.js';
import { CLASS_LABEL, idlingPeriodText, shortStopsText, spotIdOf, spotName } from './idlingText.js';
import './Idling.css';

const PAGE_SIZE = 25;

export default function IdlingSpotPage() {
  useFullPageLayout();
  const { spotId } = useParams();
  const [searchParams] = useSearchParams();

  const fallback = presetRange('7DAYS');
  const dates = searchParams.get('dates') || '';
  const paramFrom = searchParams.get('from') || '';
  const paramTo = searchParams.get('to') || '';
  const hasRange = Boolean(dates || paramFrom || paramTo);
  const from = hasRange ? paramFrom : fallback.from;
  const to = hasRange ? paramTo : fallback.to;
  const vehicle = searchParams.get('vehicle') || '';

  const [page, setPage] = useState(1);
  const [resolved, setResolved] = useState(null);

  const { spots, history, limitMin, loading, error, reload } = useIdlingData({ from, to, vehicle });

  // A link saved before a site's cells were merged still names one of its cells.
  const spot = useMemo(
    () => spots.find((s) => s.id === spotId || s.cellIds?.includes(spotId)) || null,
    [spots, spotId],
  );
  const spotLat = spot?.lat;
  const spotLng = spot?.lng;
  const hasServerName = Boolean(spot?.placeName || spot?.zoneNames?.[0]);
  const spotCoordKey = spot && !hasServerName ? coordKeyFor(spotLat, spotLng) : null;

  useEffect(() => {
    if (!spotCoordKey) return undefined;
    let alive = true;
    resolvePlace(spotLat, spotLng)
      .then((place) => {
        if (!alive) return;
        const label = place?.source === 'UNMAPPED' ? null : place?.label;
        setResolved(
          label ? { key: spotCoordKey, label, sub: place?.sub || null } : { key: spotCoordKey },
        );
      })
      .catch(() => {
        // Keep the "Unnamed area" fallback when lookup fails.
        if (alive) setResolved({ key: spotCoordKey });
      });
    return () => {
      alive = false;
    };
  }, [spotCoordKey, spotLat, spotLng]);

  const resolvedPlace =
    spotCoordKey && resolved?.key === spotCoordKey && resolved.label ? resolved : null;
  const displayName =
    spot?.placeName || spot?.zoneNames?.[0] || resolvedPlace?.label || spotName(spot);
  const events = useMemo(
    () =>
      history
        .filter((e) => spot && spotIdOf(e) === spot.id)
        .sort((a, b) => new Date(b.startAt || 0) - new Date(a.startAt || 0)),
    [history, spot],
  );

  const backTo = `/idling${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

  const mapPoints = useMemo(() => {
    if (!spot) return [];
    const base = [{ id: spot.id, lat: spot.lat, lng: spot.lng, label: displayName }];
    events.forEach((e) => {
      if (Number.isFinite(e.lat) && Number.isFinite(e.lng)) {
        base.push({ id: e._id, lat: e.lat, lng: e.lng });
      }
    });
    return base;
  }, [spot, events, displayName]);

  const stats = spot
    ? [
        {
          key: 'time',
          label: 'Excess idle time',
          value: spotMeasured(spot) ? hoursLabel(spot.hours) : 'Not measured',
          tone: 'blue',
        },
        ...(spot.ignitionHours > 0
          ? [{ key: 'key', label: 'Key on', value: hoursLabel(spot.ignitionHours), tone: 'orange' }]
          : []),
        { key: 'occ', label: 'All stops', value: num(spot.events), tone: 'violet' },
        { key: 'trucks', label: 'Vehicles', value: num(spot.trucks.length), tone: 'teal' },
        {
          key: 'waste',
          label: 'Excess waste',
          value: !spotMeasured(spot)
            ? 'Not measured'
            : spot.excessRupees != null
              ? inr(spot.excessRupees)
              : 'Unpriced',
          tone: 'red',
        },
      ]
    : [];

  const columns = [
    { key: 'vehicle', label: 'Vehicle', render: (e) => e.registrationNumber || '—' },
    { key: 'start', label: 'Start', render: (e) => (e.startAt ? formatIst(e.startAt) : '—') },
    { key: 'end', label: 'End', render: (e) => (e.endAt ? formatIst(e.endAt) : '—') },
    {
      key: 'duration',
      label: 'Duration',
      align: 'right',
      render: (e) =>
        e.durationMin == null ? (
          '—'
        ) : e.durationBasis === 'IGNITION' ? (
          <span title={keyOnNote(e).title}>
            {formatDuration(e.ignitionMin ?? e.durationMin)}
            <small className="idle-basis">{keyOnNote(e).label}</small>
          </span>
        ) : e.consumptionBasis === 'UNKNOWN' ? (
          `${formatDuration(e.unverifiedMinutes)} unverified`
        ) : (
          formatDuration(e.durationMin)
        ),
    },
    {
      key: 'class',
      label: 'Type',
      render: (e) => (
        <span className={`idle-badge${e.legitimacy ? ` idle-badge--${e.legitimacy}` : ''}`}>
          {CLASS_LABEL[e.legitimacy] || '—'}
        </span>
      ),
    },
    {
      key: 'zone',
      label: 'Place',
      render: (e) => {
        const known = e.placeName || e.zoneName || spot?.placeName || spot?.zoneNames?.[0];
        if (known) return known;
        if (coordKeyFor(e.lat, e.lng)) {
          return (
            <PlaceLabel
              lat={e.lat}
              lng={e.lng}
              showMap={false}
              showDetails={false}
              fallbackText="—"
            />
          );
        }
        return '—';
      },
    },
    {
      key: 'cost',
      label: 'Diesel cost',
      align: 'right',
      render: (e) => (
        <span>
          {e.rupees == null ? 'Unpriced' : inr(e.rupees)}
          {e.durationBasis === 'IGNITION' ? (
            <small className="idle-basis">Potential cost only</small>
          ) : null}
        </span>
      ),
    },
  ];

  const shortStops = spot
    ? shortStopsText({
        hours: spot.shortHours,
        stops: spot.shortEvents,
        rupees: spot.shortRupees,
        unpricedHours: spot.shortUnpricedHours,
        limitMin,
      })
    : null;
  const totalPages = Math.max(1, Math.ceil(events.length / PAGE_SIZE));
  const pageRows = events.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="rpt idle-report idle-detail min-w-0 w-full">
      <header className="idle-detail-head">
        <Link to={backTo} className="idle-back">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to idling
        </Link>
        <h1>{spot ? displayName : 'Idle spot'}</h1>
        <p>
          {spot
            ? `${resolvedPlace?.sub ? `${resolvedPlace.sub} · ` : ''}${coordsLabel(spot.lat, spot.lng)} · `
            : ''}
          {idlingPeriodText({ from, to })}
        </p>
      </header>

      {loading ? (
        <p className="idle-detail-status" role="status">
          Loading idle spot…
        </p>
      ) : error ? (
        <div className="idle-detail-status" role="alert">
          <p>Could not load idling data.</p>
          <button type="button" onClick={reload}>
            Retry
          </button>
        </div>
      ) : !spot ? (
        <div className="idle-detail-status">
          <p>This idle spot is not in the selected period any more.</p>
          <Link to={backTo}>Back to idling</Link>
        </div>
      ) : (
        <>
          <div className="idle-detail-top">
            <div className="idle-detail-map">
              {mapPoints.length ? (
                <PlacePreviewMap points={mapPoints} label={`Map of ${displayName}`} />
              ) : null}
            </div>
            <div className="idle-detail-side">
              <ReportKpis items={stats} />
              <div className="idle-card">
                <h2>Excess vs other idling</h2>
                <div className="idle-split" aria-label="Other idling versus excess share">
                  <span
                    style={{ width: `${(1 - (spot.excessShare || 0)) * 100}%` }}
                    className="idle-split--legit"
                  />
                  <span
                    style={{ width: `${(spot.excessShare || 0) * 100}%` }}
                    className="idle-split--excess"
                  />
                </div>
                <p className="idle-split-legend">
                  {spot.excessShare == null
                    ? 'The cost share is unknown because no fuel cost is available.'
                    : `${Math.round(spot.excessShare * 100)}% of the priced idle cost here is excess idling.`}
                </p>
                {shortStops ? <p className="idle-split-legend">{shortStops}</p> : null}
              </div>
              <div className="idle-card">
                <h2>Vehicles ({num(spot.trucks.length)})</h2>
                <ul className="idle-truck-times">
                  {trucksOfSpot(events).map((row) => (
                    <li key={row.reg}>
                      <span className="idle-truck-chip">
                        <Truck size={11} aria-hidden="true" /> {row.reg}
                      </span>
                      <span>{truckTimes(row)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <section className="idle-events">
            <h2 className="idle-section-title">Idle events ({num(events.length)})</h2>
            <OperationalTable
              charts={() => [idleTrend(events)]}
              columns={columns}
              rows={pageRows}
              rowKey={(e) => e._id}
              showing={pageRows.length}
              total={events.length}
              emptyTitle="No individual events"
              emptyHint="The stops that make up this spot are not available for this period."
            />
            <ReportFooter
              summary={`${events.length} ${events.length === 1 ? 'event' : 'events'}`}
              page={page}
              totalPages={totalPages}
              onPage={setPage}
            />
          </section>
        </>
      )}
    </div>
  );
}

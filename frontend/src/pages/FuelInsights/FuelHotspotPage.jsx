import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Clock, Database, MapPin, Truck } from 'lucide-react';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import { useApi } from '@/hooks/useApi';
import { formatNumber } from '@/utils/redesign/format';
import { fuelChangeLine } from '@/utils/fuelChange';
import { formatDateTimeIST } from '@/utils/dateUtils';
import { getHotspotIncidents, listHotspots } from '../../services/HotspotService.js';
import { fromHotspot } from '../PlaceHub/model/fuelRisk.js';
import { coordsLabel } from '../PlaceHub/model/placeLabels';
import PlacePreviewMap from '../PlaceHub/map/PlacePreviewMap.jsx';
import { ReportKpis } from '../Reports/reports/ReportFrame';
import HotspotIncidents from '../Intelligence/HotspotIncidents.jsx';
import hotspotSourceLabel from './hotspotSourceLabel.js';
import '../Idling/Idling.css';

export default function FuelHotspotPage() {
  useFullPageLayout();
  const { hotspotId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedPoint, setSelectedPoint] = useState(null);

  const backTo = location.state?.backTo || '/fuel-checks';
  const hotspotRead = useApi((signal) => listHotspots({ signal }), []);

  const hotspot = useMemo(() => {
    const items = (hotspotRead.data || []).map(fromHotspot);
    return (
      items.find(
        (h) => h.sourceId === hotspotId || h.id === hotspotId || h.id === `hotspot:${hotspotId}`,
      ) || null
    );
  }, [hotspotRead.data, hotspotId]);

  const incidentsRead = useApi(
    (signal) => getHotspotIncidents(hotspot.sourceId, { signal }),
    [hotspot?.sourceId],
    { enabled: Boolean(hotspot?.sourceId), scopeKey: `hotspot-map-incidents:${hotspot?.sourceId}` },
  );

  const validDate = (value) => value && Number.isFinite(new Date(value).getTime());

  const mapPoints = useMemo(() => {
    if (!hotspot || !Number.isFinite(hotspot.lat) || !Number.isFinite(hotspot.lng)) return [];
    const pts = [
      {
        id: hotspot.id,
        lat: hotspot.lat,
        lng: hotspot.lng,
        label: hotspot.name,
        hoverLabel: hotspot.name,
        details: [
          `${formatNumber(hotspot.incidentCount)} incidents`,
          hotspot.radiusM ? `${hotspot.radiusM} m circle` : null,
        ].filter(Boolean),
      },
    ];
    const items = incidentsRead.data?.items || [];
    items.forEach((item, idx) => {
      const lat = Number(item.lat ?? item.latitude);
      const lng = Number(item.lng ?? item.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const fuelText = fuelChangeLine({
        before: item.fuelBeforeL,
        after: item.fuelAfterL,
        change: item.fuelChangeL,
        drop: item.kind === 'THEFT',
      });
      pts.push({
        id: `inc:${item.id || idx}`,
        lat,
        lng,
        isVehicle: true,
        registrationNumber: item.registrationNumber || null,
        label: item.registrationNumber || undefined,
        hoverLabel: item.registrationNumber || 'Vehicle',
        details: [
          item.kind === 'UNAUTHORISED_REFUEL' ? 'Unapproved pump refuel' : 'Fuel drop',
          fuelText,
          item.at ? formatDateTimeIST(item.at) : null,
          [item.pumpName, item.place].filter(Boolean).join(' · ') || null,
        ].filter(Boolean),
        incident: item,
      });
    });
    return pts;
  }, [hotspot, incidentsRead.data]);

  const stats = hotspot
    ? [
        {
          key: 'incidents',
          label: 'Incidents',
          value: formatNumber(hotspot.incidentCount),
          icon: AlertTriangle,
          tone: 'red',
        },
        {
          key: 'type',
          label: 'Type',
          value: hotspot.category === 'UNAUTHORISED_REFUEL' ? 'Unapproved pump' : 'Fuel drops',
          icon: MapPin,
          tone: 'violet',
        },
        {
          key: 'source',
          label: 'Source',
          value: hotspotSourceLabel(hotspot.provenance),
          icon: Database,
          tone: 'blue',
        },
        {
          key: 'last',
          label: 'Last incident',
          value: (() => {
            if (!validDate(hotspot.lastIncidentAt)) return '—';
            const [datePart, timePart] = formatDateTimeIST(hotspot.lastIncidentAt).split(', ');
            return (
              <>
                <time style={{ display: 'block', fontSize: 16, lineHeight: 1.25 }}>{datePart}</time>
                {timePart ? (
                  <time
                    style={{
                      display: 'block',
                      fontSize: 13,
                      fontWeight: 500,
                      color: '#64748b',
                      marginTop: 2,
                    }}
                  >
                    {timePart}
                  </time>
                ) : null}
              </>
            );
          })(),
          icon: Clock,
          tone: 'teal',
        },
      ]
    : [];

  const handleReview = (target) => {
    const params = new URLSearchParams();
    params.set('fuelSubview', 'instances');
    if (target?.reg) params.set('vehicle', target.reg);
    if (target?.from) params.set('from', target.from);
    if (target?.to) params.set('to', target.to);
    navigate(`/fuel-checks?${params.toString()}`);
  };

  return (
    <div className="rpt idle-report idle-detail min-w-0 w-full">
      <header className="idle-detail-head">
        <Link to={backTo} className="idle-back">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to fuel checks
        </Link>
        <h1>{hotspot ? hotspot.name : 'Fuel hotspot'}</h1>
        <p>
          {hotspot
            ? `${coordsLabel(hotspot.lat, hotspot.lng)} · ${hotspot.radiusM} m circle · ${
                hotspot.provenance === 'network'
                  ? 'Learned across the network'
                  : hotspot.provenance === 'own-manual'
                    ? 'Marked by your team'
                    : 'Learned from your fleet'
              }`
            : 'Loading hotspot details…'}
        </p>
      </header>

      {hotspotRead.loading ? (
        <p className="idle-detail-status" role="status">
          Loading hotspot…
        </p>
      ) : hotspotRead.error ? (
        <div className="idle-detail-status" role="alert">
          <p>Could not load hotspot data.</p>
          <button type="button" onClick={hotspotRead.refetch}>
            Retry
          </button>
        </div>
      ) : !hotspot ? (
        <div className="idle-detail-status">
          <p>This hotspot was not found.</p>
          <Link to={backTo}>Back to fuel checks</Link>
        </div>
      ) : (
        <div className="idle-detail-top">
          <div className="idle-detail-map" style={{ minHeight: 500 }}>
            {mapPoints.length ? (
              <PlacePreviewMap
                osm
                points={mapPoints}
                circle={{ lat: hotspot.lat, lng: hotspot.lng, radiusM: hotspot.radiusM }}
                onSelectPoint={(pt) => {
                  if (pt.registrationNumber) {
                    setSelectedPoint(pt);
                  } else {
                    setSelectedPoint(pt);
                  }
                }}
                label={`OSM map of ${hotspot.name}`}
              />
            ) : null}
          </div>
          <div className="idle-detail-side">
            <ReportKpis items={stats} />
            {selectedPoint ? (
              <div className="idle-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Truck size={15} aria-hidden="true" />
                    {selectedPoint.hoverLabel || selectedPoint.label}
                  </h2>
                  {selectedPoint.registrationNumber ? (
                    <Link
                      to={`/vehicles/${encodeURIComponent(selectedPoint.registrationNumber)}?tab=fuel`}
                      style={{ color: '#2563eb', fontSize: 12, fontWeight: 600 }}
                    >
                      Open vehicle fuel →
                    </Link>
                  ) : null}
                </div>
                {selectedPoint.details?.length ? (
                  <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
                    {selectedPoint.details.join(' · ')}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="idle-card">
              <h2>Incidents at this hotspot</h2>
              <HotspotIncidents hotspotId={hotspot.sourceId} onReview={handleReview} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

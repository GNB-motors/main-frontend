import { googleMapsLoaderOptions } from '../../utils/googleMapsLoader.js';
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { GoogleMap, useLoadScript, MarkerF, PolylineF } from '@react-google-maps/api';
import { ShareService } from '../../services/ShareService';
import RoadTrailLayer from '../../components/map/RoadTrailLayer';
import { INDIA_CENTER, POLL_INTERVAL_MS } from '../LiveTracking/liveTrackingConstants.js';
import { NOVA_STATUS } from '../LiveTracking/statusPalettes.js';
import { LIGHT_MAP_STYLE } from '../LiveTracking/mapStyles.js';
import { plateMarkerIcon, trailArrowIcons } from '../LiveTracking/mapIcons.js';
import { formatAgoText } from '../LiveTracking/minutesAgoFormat.js';
import Icon from './PublicTrackingIcon.jsx';
import TrailOnlyPanel from './TrailOnlyPanel.jsx';
import usePublicTrail from './usePublicTrail.js';
import './PublicTracking.css';

// A past trail has no status to colour it by.
const TRAIL_ONLY_COLOR = '#2646be';

// Small dot marker for an end of the recorded path: hollow = start, filled = end.
const trailDotIcon = (color, filled = false) => {
  if (typeof window === 'undefined' || !window.google) return undefined;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18">
    <circle cx="9" cy="9" r="6" fill="${filled ? color : '#ffffff'}" stroke="${filled ? '#ffffff' : color}" stroke-width="3"/>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new window.google.maps.Size(18, 18),
    anchor: new window.google.maps.Point(9, 9),
  };
};

const minutesSince = (iso) => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.round((Date.now() - t) / 60000));
};

/**
 * Public, no-login viewer for a single shared vehicle (/track/:token). Styled to
 * match the internal live-tracking console — dark glass panel, plate-pill marker,
 * muted map — but scoped to exactly one vehicle. Renders only what the public
 * share endpoint returns; a missing/revoked/expired token shows a dead-link card.
 */
const PublicTrackingPage = () => {
  const { token } = useParams();
  const { isLoaded } = useLoadScript(googleMapsLoaderOptions);

  const [phase, setPhase] = useState('loading'); // loading | ok | dead | error
  const [vehicle, setVehicle] = useState(null);
  const [showTrail, setShowTrail] = useState(false);
  // road = road geometry from the share link (plan P4.11)
  const { phase: trailPhase, points: trail, road, load: loadTrail } = usePublicTrail(token);
  const trailLoading = trailPhase === 'loading';
  const [map, setMap] = useState(null);
  const hasDataRef = useRef(false);

  const fetchPosition = useCallback(
    async (signal) => {
      try {
        const data = await ShareService.getPublicShare(token, { signal });
        hasDataRef.current = true;
        setVehicle(data);
        setPhase('ok');
      } catch (err) {
        if (signal?.aborted) return;
        const status = err?.response?.status;
        // A definite 404 means the link is gone — show the dead card.
        if (status === 404) {
          setPhase('dead');
          return;
        }
        // Any other (transient) failure must NOT wipe a working view: only
        // surface the error card if we never managed to load the vehicle.
        if (!hasDataRef.current) setPhase('error');
      }
    },
    [token],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchPosition(controller.signal);
    return () => controller.abort();
  }, [fetchPosition]);

  // A trail-only link shows hours that are over: nothing to poll for, and its trail is the page.
  const trailOnly = vehicle?.mode === 'TRAIL';
  useEffect(() => {
    if (trailOnly) {
      setShowTrail(true);
      loadTrail();
      return undefined;
    }
    const id = setInterval(() => {
      const c = new AbortController();
      fetchPosition(c.signal);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [trailOnly, fetchPosition, loadTrail]);

  // Trail is opt-in (off by default). Toggling on lazily fetches it once.
  const toggleTrail = useCallback(() => {
    if (showTrail) {
      setShowTrail(false);
      return;
    }
    setShowTrail(true);
    loadTrail();
  }, [showTrail, loadTrail]);

  const hasFix = vehicle && vehicle.latitude != null && vehicle.longitude != null;
  const center = useMemo(
    () => (hasFix ? { lat: vehicle.latitude, lng: vehicle.longitude } : INDIA_CENTER),
    [hasFix, vehicle],
  );
  const statusMeta = NOVA_STATUS[vehicle?.status] || NOVA_STATUS.offline;
  const statusColor = trailOnly ? TRAIL_ONLY_COLOR : statusMeta.c;
  const gpsLabel = hasFix && !vehicle?.isStale ? 'Active' : 'No fix';

  const onMapLoad = useCallback(
    (loaded) => {
      setMap(loaded);
      if (hasFix) {
        loaded.panTo(center);
        loaded.setZoom(13);
      }
    },
    [center, hasFix],
  );

  useEffect(() => {
    if (map && hasFix) map.panTo(center);
  }, [map, center, hasFix]);

  // Without a live pin the trail itself says where to look.
  useEffect(() => {
    if (!map || !trailOnly || trail.length === 0) return;
    const bounds = new window.google.maps.LatLngBounds();
    trail.forEach((point) => bounds.extend(point));
    map.fitBounds(bounds, 60);
  }, [map, trailOnly, trail]);

  if (phase === 'dead' || phase === 'error') {
    const dead = phase === 'dead';
    return (
      <div className="pt-wrap">
        <div className="pt-card">
          <div className="pt-card-icon">{dead ? '🔗' : '⚠️'}</div>
          <h1>{dead ? 'This tracking link is no longer active' : 'Something went wrong'}</h1>
          <p>
            {dead
              ? 'The link may have expired or been turned off by the sender.'
              : "We couldn't load this vehicle right now. Please try again shortly."}
          </p>
        </div>
      </div>
    );
  }

  const ago = minutesSince(vehicle?.eventDateTime);

  return (
    <div className="pt-page">
      <div className="pt-brandbar">
        <span className={trailOnly ? 'pt-past' : 'pt-live'}>
          <Icon name={trailOnly ? 'route' : 'radio'} size={14} />
        </span>
        {trailOnly ? 'Shared vehicle trail' : 'Live vehicle tracking'}
      </div>

      <div className="pt-map">
        {!googleMapsLoaderOptions.googleMapsApiKey || !isLoaded ? (
          <div className="pt-map-loading">
            <div className="pt-spinner" />
            <span>Loading map…</span>
          </div>
        ) : (
          <GoogleMap
            mapContainerStyle={{ width: '100%', height: '100%' }}
            center={center}
            zoom={hasFix ? 13 : 5}
            onLoad={onMapLoad}
            options={{
              disableDefaultUI: true,
              zoomControl: true,
              clickableIcons: false,
              // One-finger pan on touch (like the Google Maps app); the embed
              // default is 'cooperative', which forces a two-finger drag.
              gestureHandling: 'greedy',
              styles: LIGHT_MAP_STYLE,
            }}
          >
            {showTrail && trail.length > 1 && (
              <>
                {road ? (
                  <RoadTrailLayer trail={road} color={statusColor} />
                ) : (
                  <PolylineF
                    path={trail}
                    options={{
                      strokeColor: statusColor,
                      strokeOpacity: 0.85,
                      strokeWeight: 4,
                      icons: trailArrowIcons(statusColor),
                    }}
                  />
                )}
                <MarkerF position={trail[0]} icon={trailDotIcon(statusColor)} />
                {trailOnly && (
                  <MarkerF position={trail.at(-1)} icon={trailDotIcon(statusColor, true)} />
                )}
              </>
            )}
            {hasFix && (
              <MarkerF
                position={center}
                icon={plateMarkerIcon(vehicle.registrationNumber, statusColor)}
              />
            )}
          </GoogleMap>
        )}
        {phase === 'ok' && !trailOnly && !hasFix && (
          <div className="pt-nofix">Location unavailable — waiting for a GPS fix.</div>
        )}
        {showTrail && trailPhase === 'ready' && trail.length < 2 && (
          <div className="pt-nofix">No position was recorded in these hours.</div>
        )}
        {showTrail && trailPhase === 'failed' && (
          <div className="pt-nofix">
            The trail could not be loaded.{' '}
            <button type="button" className="pt-retry" onClick={loadTrail}>
              Try again
            </button>
          </div>
        )}
      </div>

      {vehicle && (
        <div className="pt-panel">
          {trailOnly ? (
            <TrailOnlyPanel vehicle={vehicle} color={statusColor} />
          ) : (
            <>
              <div className="pt-panel-head">
                <div className="pt-tile" style={{ '--c': statusColor }}>
                  <Icon name="truck" size={22} />
                </div>
                <div className="pt-idblock">
                  <div className="pt-plate">{vehicle.registrationNumber}</div>
                  <div className="pt-sub">{vehicle.label || 'Shared live location'}</div>
                </div>
                <span className="pt-chip" style={{ '--c': statusColor, '--tint': statusMeta.tint }}>
                  <i />
                  {statusMeta.label}
                </span>
              </div>

              <div className="pt-metrics">
                <div className="pt-metric">
                  <div className="k">Speed</div>
                  <div className="v">
                    {vehicle.speed != null ? `${Math.round(vehicle.speed)} km/h` : '—'}
                  </div>
                </div>
                <div className="pt-metric">
                  <div className="k">Ignition</div>
                  <div className={`v ${vehicle.ignition === 'ON' ? 'ok' : 'off'}`}>
                    {vehicle.ignition || '—'}
                  </div>
                </div>
                <div className="pt-metric">
                  <div className="k">GPS</div>
                  <div className={`v ${gpsLabel === 'Active' ? 'ok' : 'off'}`}>{gpsLabel}</div>
                </div>
              </div>

              <div className="pt-lines">
                <div className="pt-line">
                  <Icon name="pin" />
                  <span>
                    {hasFix
                      ? `${vehicle.latitude.toFixed(4)}, ${vehicle.longitude.toFixed(4)}`
                      : 'GPS position unavailable'}
                  </span>
                </div>
                <div className="pt-line">
                  <Icon name="clock" />
                  <span>{ago != null ? `Updated ${formatAgoText(ago)}` : 'Awaiting update'}</span>
                </div>
              </div>
            </>
          )}

          {vehicle.trailHours > 0 && hasFix && (
            <button
              className={`pt-panel-trail ${showTrail ? 'on' : ''}`}
              onClick={toggleTrail}
              disabled={trailLoading}
            >
              <Icon name="route" size={16} />
              {trailLoading ? 'Loading trail…' : showTrail ? 'Hide trail' : 'Show trail'}
            </button>
          )}

          {showTrail && road && (
            <div className="pt-secure">
              Road data ©{' '}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                OpenStreetMap contributors
              </a>
            </div>
          )}
          <div className="pt-secure">Shared securely · you can only see this one vehicle</div>
        </div>
      )}
    </div>
  );
};

export default PublicTrackingPage;

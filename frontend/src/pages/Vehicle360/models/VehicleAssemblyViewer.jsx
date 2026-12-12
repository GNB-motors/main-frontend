import { useEffect, useId, useRef, useState } from 'react';
import { Maximize, Minimize, Minus, Plus, RotateCcw } from 'lucide-react';
import { formatLitres, formatNum, timeAgo } from '../../../utils/formatters';
import { buildSignaTipAssembly } from './signaTipAssembly';
import { createAssemblyScene } from './vehicleAssemblyScene';

const builders = { 'tata-signa-5530': buildSignaTipAssembly };
const partGroups = [
  ['tractor', false, 'Tractor and cab'],
  ['trailer', false, 'Trailer systems'],
  ['tractor', true, 'Tractor tyres and brakes'],
  ['trailer', true, 'Trailer tyres and brakes'],
];

function levelPercent(reading) {
  const { percent, litres, capacityL } = reading ?? {};
  if (Number.isFinite(percent)) return percent >= 0 && percent <= 100 ? percent : null;
  return Number.isFinite(litres) && capacityL > 0 && litres >= 0 && litres <= capacityL
    ? (litres / capacityL) * 100
    : null;
}

function PartReading({ metric, fuel, def }) {
  if (metric === 'fuel' || metric === 'def') {
    const reading = metric === 'fuel' ? fuel : def;
    const percent = levelPercent(reading);
    const validLitres = Number.isFinite(reading?.litres) && reading.litres >= 0;
    return (
      <div className="vhmodel-reading">
        <strong>
          {validLitres
            ? formatLitres(reading.litres)
            : percent != null
              ? `${formatNum(percent, { decimals: 1 })}% full`
              : 'Level unavailable'}
        </strong>
        {reading?.capacityL > 0 ? (
          <span>{formatLitres(reading.capacityL)} tank capacity</span>
        ) : null}
        {reading?.at ? <span>Last reading {timeAgo(reading.at)}</span> : null}
      </div>
    );
  }
  const signal = {
    tyre: 'Tyre pressure',
    brake: 'Brake chamber air pressure',
    air: 'Reservoir air pressure',
  }[metric];
  return signal ? <p className="vhmodel-missing">{signal} unavailable for this vehicle.</p> : null;
}

export default function VehicleAssemblyViewer({
  definition,
  reg,
  fuel,
  def,
  fallback,
  onRefreshLevels,
}) {
  const host = useRef(null);
  const viewer = useRef(null);
  const scene = useRef(null);
  const pendingFocus = useRef(null);
  const partSelect = useId();
  const hint = useId();
  const [status, setStatus] = useState('loading');
  const [parts, setParts] = useState([]);
  const [selected, setSelected] = useState('');
  const [chassis, setChassis] = useState(false);
  const [tipped, setTipped] = useState(false);
  const [axleRaised, setAxleRaised] = useState(false);
  const [airTrailer, setAirTrailer] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const offersAirPreview = definition.body?.alternateFrontLift;
  const hasLiftAxle = definition.body?.frontLift || airTrailer;
  const inspectingTank = selected === 'fuel' || selected === 'def';
  const tankLevel = inspectingTank ? levelPercent(selected === 'fuel' ? fuel : def) : null;

  useEffect(() => {
    const onFullscreen = () => setExpanded(document.fullscreenElement === viewer.current);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  useEffect(() => {
    if (!inspectingTank || !onRefreshLevels) return undefined;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') onRefreshLevels();
    };
    const interval = window.setInterval(refreshWhenVisible, 60_000);
    return () => window.clearInterval(interval);
  }, [inspectingTank, onRefreshLevels]);

  useEffect(() => {
    const node = host.current;
    const unavailable = () => {
      scene.current?.dispose();
      scene.current = null;
      setStatus('unavailable');
    };
    try {
      const configuration = airTrailer
        ? { ...definition, body: { ...definition.body, frontLift: true } }
        : definition;
      scene.current = createAssemblyScene(
        node,
        () => builders[definition.family](configuration, { decals: true }),
        {
          onPick: (id) => {
            const part = scene.current?.parts.find((candidate) => candidate.id === id);
            if (!part) return;
            if (part.chassis) setChassis(true);
            scene.current.focus(id);
            setSelected(id);
          },
          onUnavailable: unavailable,
        },
      );
      setParts(scene.current.parts);
      setStatus('ready');
    } catch {
      unavailable();
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [definition, airTrailer]);

  useEffect(() => {
    scene.current?.update({
      selected,
      chassis,
      tipped,
      axleRaised,
      fuel: levelPercent(fuel),
      def: levelPercent(def),
    });
    if (pendingFocus.current != null) {
      scene.current?.focus(pendingFocus.current);
      pendingFocus.current = null;
    }
  }, [selected, chassis, tipped, axleRaised, airTrailer, fuel, def]);

  const selectedPart = parts.find(({ id }) => id === selected);
  const choosePart = (id) => {
    pendingFocus.current = id;
    setChassis(Boolean(parts.find((part) => part.id === id)?.chassis));
    setSelected(id);
  };

  if (status === 'unavailable') {
    return (
      <div className="vhmodel-fallback">
        {fallback}
        <p role="status">3D view unavailable in this browser.</p>
      </div>
    );
  }

  return (
    <div className="vhmodel" ref={viewer}>
      <div className="vhmodel-title">
        <strong>{definition.name}</strong>
        <span>{definition.trailerName ?? 'Tractor only'} · Reference assembly</span>
      </div>
      <div className="vhmodel-stage">
        <div
          ref={host}
          className="vhmodel-canvas"
          role="img"
          aria-label={`3D model of ${reg}`}
          aria-describedby={status === 'ready' && !selectedPart ? hint : undefined}
        />
        {status === 'loading' ? (
          <span className="vhmodel-loading" role="status">
            Loading 3D model…
          </span>
        ) : null}
        {status === 'ready' ? (
          <div className="vhmodel-camera" role="group" aria-label="Model camera">
            <button
              type="button"
              title="Zoom in"
              aria-label="Zoom in on model"
              onClick={() => scene.current?.zoom(1.25)}
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              title="Zoom out"
              aria-label="Zoom out on model"
              onClick={() => scene.current?.zoom(0.8)}
            >
              <Minus size={15} />
            </button>
            <button
              type="button"
              title="Reset view"
              aria-label="Reset model view"
              onClick={() => scene.current?.focus('')}
            >
              <RotateCcw size={15} />
            </button>
            {document.fullscreenEnabled ? (
              <button
                type="button"
                aria-label={
                  expanded ? 'Exit full-screen model view' : 'Expand model to full screen'
                }
                title={expanded ? 'Exit full screen' : 'Full screen'}
                onClick={() => {
                  const operation = expanded
                    ? document.exitFullscreen()
                    : viewer.current?.requestFullscreen();
                  operation?.catch(() => {});
                }}
              >
                {expanded ? <Minimize size={15} /> : <Maximize size={15} />}
              </button>
            ) : null}
          </div>
        ) : null}
        {inspectingTank && status === 'ready' ? (
          <div className="vhmodel-tank-level" aria-live="polite">
            <span>{selected === 'fuel' ? 'Diesel' : 'AdBlue'}</span>
            <strong>
              {tankLevel == null
                ? 'Level unavailable'
                : `${formatNum(tankLevel, { decimals: 1 })}% full`}
            </strong>
            {tankLevel != null ? (
              <meter min={0} max={100} value={tankLevel} aria-label="Tank fill level" />
            ) : null}
          </div>
        ) : null}
      </div>
      {status === 'ready' ? (
        <>
          <div className="vhmodel-controls">
            <label htmlFor={partSelect}>Inspect part</label>
            <select
              id={partSelect}
              value={selected}
              onChange={(event) => choosePart(event.target.value)}
            >
              <option value="">Full assembly</option>
              {partGroups.map(([assembly, wheelEnd, title]) => (
                <optgroup key={title} label={title}>
                  {parts
                    .filter(
                      (part) =>
                        part.assembly === assembly &&
                        (part.metric === 'brake' || part.metric === 'tyre') === wheelEnd,
                    )
                    .map(({ id, title: partTitle }) => (
                      <option key={id} value={id}>
                        {partTitle}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={chassis}
              onClick={() => {
                setSelected('');
                setChassis(!chassis);
                scene.current?.focus('');
              }}
            >
              Chassis view
            </button>
            {definition.body ? (
              <button
                type="button"
                aria-pressed={tipped}
                disabled={chassis}
                onClick={() => setTipped(!tipped)}
              >
                Tip preview
              </button>
            ) : null}
            {offersAirPreview ? (
              <button
                type="button"
                aria-pressed={airTrailer}
                onClick={() => {
                  setAirTrailer(!airTrailer);
                  setAxleRaised(false);
                  setSelected('');
                  setChassis(false);
                  setTipped(false);
                }}
              >
                Air suspension preview
              </button>
            ) : null}
            {hasLiftAxle ? (
              <button
                type="button"
                aria-pressed={axleRaised}
                onClick={() => setAxleRaised(!axleRaised)}
              >
                {axleRaised ? 'Lower trailer axle' : 'Lift trailer axle'}
              </button>
            ) : null}
          </div>
          <div className="vhmodel-detail" aria-live="polite">
            {selectedPart ? (
              <>
                <strong>{selectedPart.title}</strong>
                <p>{selectedPart.detail}</p>
                {selectedPart.airAxleKey ? (
                  <p className="vhmodel-missing">
                    Preview · axle {axleRaised ? 'raised' : 'lowered'}
                  </p>
                ) : null}
                <PartReading metric={selectedPart.metric} fuel={fuel} def={def} />
              </>
            ) : (
              <p id={hint}>Drag to rotate. Select a part on the model or use the inspector.</p>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

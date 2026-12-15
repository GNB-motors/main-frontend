const signaTractors = [
  {
    axleClass: '4x2',
    axleLabel: '4×2',
    tractorAxles: 2,
    wheelbase: 3.32,
    // Tata Signa 5530.S 4×2 leaflet, 32 m³ tip body, dimensions in metres.
    body: {
      length: 7.811,
      width: 2.4,
      height: 1.7,
      frontLift: false,
      alternateFrontLift: true,
    },
  },
  {
    axleClass: '6x4',
    axleLabel: '6×4',
    tractorAxles: 3,
    wheelbase: 3.8,
    // Tata 38 WB bogie tractor with Cheema's 29 ft, 32 m³ front-lift reference.
    body: { length: 8.8392, width: 2.4384, height: 1.524, frontLift: true },
  },
];

const catalog = signaTractors.map((tractor) => ({
  ...tractor,
  family: 'tata-signa-5530',
  id: `signa-5530s-${tractor.axleClass}-tip`,
  name: `Tata Signa 5530.S ${tractor.axleLabel}`,
  trailerName: '32 m³ tri-axle tip trailer',
}));
const tractorOnly = catalog.map((definition) => ({
  ...definition,
  id: `signa-5530s-${definition.axleClass}-tractor`,
  trailerName: null,
  body: null,
}));

export const [signa4x2TipTrailer, signaTipTrailer] = catalog;

function normalize(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[×*]/g, 'x')
    .replace(/[_.-]+/g, ' ')
    .trim();
}

const layoutsIn = (text) => [
  ...new Set(
    Array.from(text.matchAll(/\b(\d+)\s*x\s*(\d+)\b/g), ([, n, driven]) => `${n}x${driven}`),
  ),
];
const isSigna5530 = (model) =>
  /^(?:(?:tata(?:\s+motors)?)\s+)?(?:signa\s*)?5530(?:\s*s)?\b/.test(model) &&
  !/\b(?:prima|lng|cng)\b/.test(model);

export function vehicleAssemblyOptions({ fleetMaster, fleetEdge }) {
  const masterModel = normalize(fleetMaster?.model);
  const providerModel = normalize(fleetEdge?.vehicleModel);
  const make = [fleetMaster?.manufacturer, fleetEdge?.manufacturer]
    .map(normalize)
    .find((value) => value && value !== 'unknown');
  const model = masterModel || providerModel;
  const tata = make ? /^tata\b/.test(make) : /^(?:tata\s+)?signa\b|^tata\b/.test(model);
  if (!tata || !isSigna5530(model)) return [];

  // Operator-entered fields take precedence over legacy labels and OEM feed names.
  const recordedAxle = normalize(fleetMaster?.axleClass);
  const masterLayouts = layoutsIn(masterModel);
  const providerLayouts = isSigna5530(providerModel) ? layoutsIn(providerModel) : [];
  const candidates = layoutsIn(recordedAxle);
  const layouts = candidates.length
    ? candidates
    : masterLayouts.length
      ? masterLayouts
      : providerLayouts;
  if (layouts.length > 1) return [];
  const [axleClass] = layouts;

  const body = normalize(fleetMaster?.bodyType);
  const trailer = body || model;
  const bare = /\b(?:tractor\s*only|prime\s*mover\s*only|bare\s*chassis)\b/.test(trailer);
  const tip = /\b(?:tip(?:ping)?\s*trailer|tipper\s*trailer|trailer\s*tipper)\b/.test(trailer);
  if (
    !bare &&
    (/\b(?:flat\s*bed|side\s*wall|tanker|bulker|container|low\s*bed)\b/.test(trailer) ||
      (body && !tip))
  )
    return [];
  const capacity = trailer.match(/\b(\d+)\s*(?:cu\s*m\b|m3\b|m³)/);
  if (!bare && capacity && Number(capacity[1]) !== 32) return [];

  const options = bare ? tractorOnly : catalog;
  return axleClass ? options.filter((option) => option.axleClass === axleClass) : options;
}

export function vehicleAssemblyFor(profile) {
  const options = vehicleAssemblyOptions(profile);
  return options.length === 1 ? options[0] : null;
}

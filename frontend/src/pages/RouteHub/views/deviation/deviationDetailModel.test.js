import { describe, it, expect } from 'vitest';
import {
  NO_USUAL_ROAD_CAPTION,
  costLabel,
  deviationDetailModel,
  stopsDuringRows,
  tripHeader,
} from './deviationDetailModel';

describe('tripHeader', () => {
  it('says which run it was and where it went', () => {
    expect(
      tripHeader({ leg: 'LADEN', pickupName: 'FARAKKA AMBUJA PLANT', dropName: 'DANKUNI SIDING' }),
    ).toBe('On a loaded run · FARAKKA AMBUJA PLANT → DANKUNI SIDING');
  });

  it('names an empty run', () => {
    expect(tripHeader({ leg: 'RETURN', pickupName: 'Plant A' })).toBe(
      'On an empty run · Plant A → —',
    );
    expect(tripHeader({ leg: 'EMPTY' })).toBeNull();
  });

  it('is null without a trip, so the screen can hide the line', () => {
    expect(tripHeader(null)).toBeNull();
  });
});

describe('costLabel', () => {
  it('is an em dash when the cost is unknown', () => {
    expect(costLabel(null)).toBe('—');
    expect(costLabel(undefined)).toBe('—');
  });

  it('never shows a zero for an unknown cost', () => {
    expect(costLabel(0)).toBe('₹0');
    expect(costLabel(null)).not.toBe('₹0');
  });

  it('writes the rupees', () => {
    expect(costLabel(1240)).toBe('₹1,240');
  });
});

describe('stopsDuringRows', () => {
  it('keeps the facts: where, when and for how long', () => {
    const rows = stopsDuringRows([
      {
        startAt: '2026-11-01T15:00:00Z',
        endAt: '2026-11-01T15:35:00Z',
        durationMin: 35,
        place: { name: 'Mohania', lat: 24.37, lng: 84.98 },
      },
    ]);
    expect(rows[0].placeName).toBe('Mohania');
    expect(rows[0].durationMin).toBe(35);
  });

  it('copes with no place', () => {
    const rows = stopsDuringRows([
      {
        startAt: '2026-11-01T15:00:00Z',
        endAt: '2026-11-01T15:35:00Z',
        durationMin: 35,
        place: null,
      },
    ]);
    expect(rows[0].placeName).toBeNull();
  });

  it('is an empty list for an empty list', () => {
    expect(stopsDuringRows([])).toEqual([]);
  });
});

describe('deviationDetailModel', () => {
  const detail = {
    geometry: {
      exitPoint: { lat: 23.9, lng: 85.2, at: '2026-11-01T14:55:00Z' },
      rejoinPoint: { lat: 23.95, lng: 85.3, at: '2026-11-01T15:23:00Z' },
      offRoute: [
        [23.9, 85.2],
        [23.92, 85.25],
        [23.95, 85.3],
      ],
    },
    usualRoute: [
      [23.8, 85.1],
      [23.95, 85.3],
    ],
    trip: {
      autoTripId: 't1',
      leg: 'LADEN',
      pickupName: 'FARAKKA AMBUJA PLANT',
      dropName: 'DANKUNI SIDING',
    },
    stopsDuring: [
      {
        startAt: '2026-11-01T15:00:00Z',
        endAt: '2026-11-01T15:35:00Z',
        durationMin: 35,
        place: { name: 'Mohania', lat: 24.37, lng: 84.98 },
      },
    ],
  };

  it('has the usual road when the API sent one', () => {
    const model = deviationDetailModel(detail, null);
    expect(model.hasUsualRoad).toBe(true);
    expect(model.noUsualRoadCaption).toBeNull();
  });

  it('uses nested road-engine geometry returned by the API', () => {
    const result = deviationDetailModel({
      roadEngine: { usualRoute: detail.usualRoute, geometry: detail.geometry },
    });
    expect(result.hasUsualRoad).toBe(true);
    expect(result.offRoute).toHaveLength(3);
  });

  it('says why the usual road is not drawn when it is missing', () => {
    const model = deviationDetailModel({ ...detail, usualRoute: null }, null);
    expect(model.hasUsualRoad).toBe(false);
    expect(model.noUsualRoadCaption).toBe(NO_USUAL_ROAD_CAPTION);
  });

  it('keeps the off-route part apart from the road as driven', () => {
    const model = deviationDetailModel(detail, null);
    expect(model.offRoute).toHaveLength(3);
    expect(model.exitPoint.lat).toBe(23.9);
    expect(model.rejoinPoint.lat).toBe(23.95);
  });

  it('gives the header', () => {
    expect(deviationDetailModel(detail, null).header).toContain('On a loaded run');
  });

  it('lists the stops while off the usual road', () => {
    const model = deviationDetailModel(detail, null);
    expect(model.stopsDuring).toHaveLength(1);
    expect(model.stopsDuring[0].placeName).toBe('Mohania');
  });

  it('never writes a reason for a stop', () => {
    const model = deviationDetailModel(detail, null);
    const text = JSON.stringify(model.stopsDuring);
    expect(text).not.toMatch(/drink|liquor|theft|suspicious/i);
  });

  it('falls back to the feed row when the new fields are not there', () => {
    const model = deviationDetailModel(null, {
      startedAt: '2026-11-01T14:55:00Z',
      durationMin: 28,
    });
    expect(model.durationMin).toBe(28);
    expect(model.exitAt).toBe('2026-11-01T14:55:00Z');
  });
});

describe('deviationDetailModel: only what was checked', () => {
  const event = {
    startedAt: '2026-12-24T15:54:10Z',
    endedAt: '2026-12-24T16:38:13Z',
    trip: { leg: 'LADEN', pickupName: 'Plant A', dropName: null },
  };
  const detour = {
    exitPoint: { lat: 25.5, lng: 84.3, at: '2026-12-24T15:48:10Z' },
    rejoinPoint: { lat: 25.6, lng: 84.4, at: '2026-12-24T16:44:13Z' },
  };

  it('takes the times from where it left and came back, not the first and last fix between', () => {
    const model = deviationDetailModel({ event, detour }, null);
    expect(model.exitAt).toBe(detour.exitPoint.at);
    expect(model.rejoinAt).toBe(detour.rejoinPoint.at);
  });

  it('a truck never seen coming back has no return time', () => {
    const model = deviationDetailModel({ event, detour: { ...detour, rejoinPoint: null } }, null);
    expect(model.rejoinAt).toBeNull();
  });

  it('“did not stop” needs a list; without one the stops were not checked', () => {
    expect(deviationDetailModel({ event, detour }, null).stopsChecked).toBe(false);
    expect(deviationDetailModel({ event, detour, stopsDuring: null }, null).stopsChecked).toBe(
      false,
    );
    // The top-level answer wins: the road-engine block cannot say “unknown”.
    const unknown = { event, detour, stopsDuring: null, roadEngine: { stopsDuring: [] } };
    expect(deviationDetailModel(unknown, null).stopsChecked).toBe(false);
    const none = deviationDetailModel({ event, detour, stopsDuring: [] }, null);
    expect(none).toMatchObject({ stopsChecked: true, stopsDuring: [] });
    expect(
      deviationDetailModel({ event, detour, roadEngine: { stopsDuring: [] } }, null).stopsChecked,
    ).toBe(true);
  });

  it('has no header line when the trip block carries no names', () => {
    expect(
      deviationDetailModel({ event, detour, trip: { status: 'OPEN' } }, null).header,
    ).toBeNull();
  });
});

describe('deviationDetailModel: an unmeasured figure is never a zero', () => {
  it('keeps a null distance and cost null', () => {
    const model = deviationDetailModel(null, {
      extraKmEstimate: null,
      estimatedExtraCostInr: null,
    });
    expect(model.extraKmEstimate).toBeNull();
    expect(model.costInr).toBeNull();
    expect(model.cost).toBe('—');
    expect(model.extraKnown).toBe(false);
    expect(model.costKnown).toBe(false);
  });

  it('treats a field the old backend never sent as not measured', () => {
    const model = deviationDetailModel(null, { startedAt: '2026-11-01T14:55:00Z' });
    expect(model.extraKmEstimate).toBeNull();
    expect(model.costInr).toBeNull();
    expect(model.cost).toBe('—');
    expect(model.extraKnown).toBe(false);
    expect(model.costKnown).toBe(false);
  });

  it('keeps a measured zero a zero', () => {
    const model = deviationDetailModel(null, {
      extraKmEstimate: 0,
      estimatedExtraCostInr: 0,
      maxOffKm: 0.4,
    });
    expect(model.extraKmEstimate).toBe(0);
    expect(model.costInr).toBe(0);
    expect(model.cost).toBe('₹0');
    expect(model.extraKnown).toBe(true);
    expect(model.costKnown).toBe(true);
  });

  it('knows a detour with no usual road to compare against was not measured', () => {
    const model = deviationDetailModel(null, {
      extraKmEstimate: 0,
      estimatedExtraCostInr: 0,
      maxOffKm: 5,
    });
    expect(model.extraKnown).toBe(false);
    expect(model.costKnown).toBe(false);
    expect(model.cost).toBe('₹0');
  });
});

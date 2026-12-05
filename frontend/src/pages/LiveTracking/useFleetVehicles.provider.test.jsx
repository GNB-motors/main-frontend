import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import useFleetVehicles from './useFleetVehicles.js';

const row = (over) => ({
  registrationNumber: 'WB11AB1234',
  latitude: 22.5,
  longitude: 88.3,
  eventDateTime: new Date().toISOString(),
  vehicle: { manufacturer: 'Tata Motors', model: 'Signa' },
  ...over,
});

describe('useFleetVehicles provider vs manufacturer', () => {
  it('keeps the chassis make for a WheelsEye-tracked truck and exposes the GPS vendor apart', () => {
    const { result } = renderHook(() =>
      useFleetVehicles({ rawPositions: [row({ provider: 'WHEELSEYE' })], vehiclesMeta: {}, searchQuery: '', filter: 'all' }),
    );
    const [v] = result.current.vehicles;
    expect(v.provider).toBe('WHEELSEYE');
    expect(v.manufacturer).not.toBe('WheelsEye');
    expect(v.manufacturer).toBe(
      renderHook(() => useFleetVehicles({ rawPositions: [row({})], vehiclesMeta: {}, searchQuery: '', filter: 'all' })).result
        .current.vehicles[0].manufacturer,
    );
  });
});

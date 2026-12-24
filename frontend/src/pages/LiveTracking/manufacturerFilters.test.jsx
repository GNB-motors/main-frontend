import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import useFleetVehicles from './useFleetVehicles.js';
import { normalizeManufacturer, toggleManufacturer, vehicleBucket } from './manufacturerFilters.js';

const rawPositions = ['T1', 'A1', 'V1', 'U1'].map((registrationNumber) => ({
  registrationNumber,
  latitude: 25,
  longitude: 84,
  speed: 20,
}));
const vehiclesMeta = {
  T1: { manufacturer: 'TATA MOTORS', model: '5555' },
  A1: { manufacturer: 'Ashok Leyland' },
  V1: { manufacturer: 'Volvo' },
};
function useFleet(overrides = {}) {
  return useFleetVehicles({
    rawPositions,
    vehiclesMeta,
    filter: 'all',
    searchQuery: '',
    selectedId: null,
    ...overrides,
  });
}

describe('manufacturer fleet scope', () => {
  it('includes future and unclassified makes in All and exposes metadata-only choices', () => {
    const { result } = renderHook(() =>
      useFleet({ vehiclesMeta: { ...vehiclesMeta, X: { manufacturer: 'Eicher' } } }),
    );
    expect(result.current.filteredVehicles).toHaveLength(4);
    expect(result.current.manufacturers).toEqual(['Tata', 'Ashok Leyland', 'Volvo', 'Eicher']);
  });
  it('does not surface a make chip for a live WheelsEye-fed truck whose master make has no own feed', () => {
    const { result } = renderHook(() =>
      useFleetVehicles({
        rawPositions: [
          {
            registrationNumber: 'UP64AT2159',
            latitude: 25,
            longitude: 84,
            speed: 10,
            provider: 'WHEELSEYE',
          },
        ],
        vehiclesMeta: { UP64AT2159: { manufacturer: 'Mahindra' } },
        filter: 'all',
        searchQuery: '',
        selectedId: null,
      }),
    );
    // The Mahindra truck is tracked via WheelsEye, so it lives in the WheelsEye
    // bucket; no permanently-empty 'Mahindra' chip should appear beside it.
    expect(result.current.manufacturers).toEqual(['WheelsEye']);
  });
  it('keeps counts, map, search and selected vehicle within the manufacturer scope', () => {
    const { result } = renderHook(() =>
      useFleet({ selectedManufacturers: ['Tata'], selectedId: 'live-A1', searchQuery: '5555' }),
    );
    expect(result.current.counts.all).toBe(1);
    expect(result.current.filteredVehicles.map((v) => v.plate)).toEqual(['T1']);
    expect(result.current.mapVehicles.map((v) => v.plate)).toEqual(['T1']);
    expect(result.current.selectedVehicle).toBeNull();
  });
  it('supports unclassified records and resets the final toggle to All', () => {
    const { result } = renderHook(() => useFleet({ selectedManufacturers: ['Unclassified'] }));
    expect(result.current.filteredVehicles.map((v) => v.plate)).toEqual(['U1']);
    expect(toggleManufacturer(['Tata'], 'Tata')).toEqual([]);
    expect(normalizeManufacturer(' ashok-leyland ')).toBe('Ashok Leyland');
  });
});

describe('vehicleBucket — group by telematics source', () => {
  it('buckets any WheelsEye-fed truck under WheelsEye, keeps make for other feeds', () => {
    expect(vehicleBucket({ provider: 'WHEELSEYE', manufacturer: 'Tata' })).toBe('WheelsEye');
    expect(vehicleBucket({ provider: 'WHEELSEYE', manufacturer: '' })).toBe('WheelsEye');
    expect(vehicleBucket({ provider: null, manufacturer: 'Tata' })).toBe('Tata');
    expect(vehicleBucket({ provider: 'IALERT', manufacturer: 'Ashok Leyland' })).toBe(
      'Ashok Leyland',
    );
    expect(vehicleBucket({ manufacturer: '' })).toBe('Unclassified');
  });

  it('a WheelsEye-tracked Tata truck filters under WheelsEye, not Tata', () => {
    const wheelseyeRows = [
      {
        registrationNumber: 'WE1',
        latitude: 25,
        longitude: 84,
        speed: 10,
        provider: 'WHEELSEYE',
        vehicle: { manufacturer: 'Tata Motors' },
      },
      {
        registrationNumber: 'FE1',
        latitude: 25,
        longitude: 84,
        speed: 10,
        vehicle: { manufacturer: 'Tata Motors' },
      },
    ];
    const base = {
      rawPositions: wheelseyeRows,
      vehiclesMeta: {},
      filter: 'all',
      searchQuery: '',
      selectedId: null,
    };
    const all = renderHook(() => useFleetVehicles(base)).result.current;
    expect(all.manufacturers).toEqual(['WheelsEye', 'Tata']);

    const onlyWheelseye = renderHook(() =>
      useFleetVehicles({ ...base, selectedManufacturers: ['WheelsEye'] }),
    ).result.current;
    expect(onlyWheelseye.filteredVehicles.map((v) => v.plate)).toEqual(['WE1']);

    const onlyTata = renderHook(() =>
      useFleetVehicles({ ...base, selectedManufacturers: ['Tata'] }),
    ).result.current;
    expect(onlyTata.filteredVehicles.map((v) => v.plate)).toEqual(['FE1']);
  });
});

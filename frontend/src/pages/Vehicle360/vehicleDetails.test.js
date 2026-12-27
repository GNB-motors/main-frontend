import { describe, expect, it } from 'vitest';
import { vehicleDetailGroups } from './vehicleDetails';

const rowsOf = (groups) => groups.flatMap((group) => group.rows);
const valueOf = (groups, label) => rowsOf(groups).find(([l]) => l === label)?.[1];

const profile = {
  fleetMaster: {
    manufacturer: 'TATA',
    model: 'Test 4825',
    vehicleCategory: 'UNKNOWN',
    chassisNumber: 'TESTCHASSIS000001',
    axleCount: 3,
    axleClass: '6x4',
  },
  telematicsProvider: 'WHEELSEYE',
  trackingDevices: [
    { provider: 'WHEELSEYE', deviceId: null, lastReportedAt: new Date().toISOString() },
  ],
};

describe('vehicle details', () => {
  it('names the WheelsEye box and says each fact once', () => {
    const groups = vehicleDetailGroups(profile, 'WB01ZZ0001');
    expect(groups.map((group) => group.title)).toEqual([
      'Vehicle',
      'Registration',
      'Tracking device',
    ]);
    expect(valueOf(groups, 'Provider')).toBe('WheelsEye');
    const labels = rowsOf(groups).map(([label]) => label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).not.toContain('Cellular');
    expect(labels).not.toContain('Known to');
  });

  it('leaves out what nobody recorded, but offers the category', () => {
    const groups = vehicleDetailGroups(profile, 'WB01ZZ0001');
    expect(rowsOf(groups).map(([label]) => label)).not.toContain('Body');
    // The classifier wrote UNKNOWN: that is no category.
    expect(rowsOf(groups)).toContainEqual(['Category', null]);
    expect(valueOf(groups, 'Axles')).toBe('3 (6x4)');
  });

  it('lists both boxes of a truck that has two', () => {
    const groups = vehicleDetailGroups(
      {
        ...profile,
        trackingDevices: [
          { provider: 'IALERT', deviceId: 'OBU-TEST-1', lastReportedAt: null },
          { provider: 'WHEELSEYE', deviceId: null, lastReportedAt: null },
        ],
      },
      'WB01ZZ0001',
    );
    const devices = groups.filter((group) => group.title.startsWith('Tracking device'));
    expect(devices.map((group) => group.rows[0][1])).toEqual(['iALERT', 'WheelsEye']);
    expect(devices[0].rows).toContainEqual(['Device ID', 'OBU-TEST-1']);
    expect(devices[1].rows).toContainEqual(['Last reading', 'No reading yet']);
  });

  it('still names the provider for a backend that sends no list of boxes', () => {
    const groups = vehicleDetailGroups(
      { fleetMaster: null, telematicsProvider: 'FLEETEDGE', ialert: null },
      'WB01ZZ0001',
    );
    expect(valueOf(groups, 'Provider')).toBe('FleetEdge');
  });
});

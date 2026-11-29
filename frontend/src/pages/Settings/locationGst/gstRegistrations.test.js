import { describe, expect, it } from 'vitest';
import {
  assignmentPlan,
  defaultSelection,
  locationsSummary,
  movedHere,
  needsPassword,
  registrationsFrom,
  savePatches,
} from './gstRegistrations';

const branches = [
  { _id: 'b1', name: 'Chennai' },
  { _id: 'b2', name: 'Durgapur' },
  { _id: 'b3', name: 'Asansol' },
];
const settings = new Map([
  ['b1', { gstin: '33aapfu0939f1zs', ewbUsername: 'gnb', hasEwbPassword: true }],
  ['b2', { gstin: '33AAPFU0939F1ZS', ewbUsername: 'gnb', hasEwbPassword: true }],
  ['b3', { gstin: '' }],
]);

describe('gstRegistrations', () => {
  it('groups branches that share a GSTIN into one registration', () => {
    const { registrations, unassigned } = registrationsFrom(branches, settings);
    expect(registrations).toHaveLength(1);
    expect(registrations[0].gstin).toBe('33AAPFU0939F1ZS');
    expect(registrations[0].branches.map((b) => b._id)).toEqual(['b1', 'b2']);
    expect(unassigned.map((b) => b._id)).toEqual(['b3']);
  });

  it('starts the first registration with every location, a later one with the rest', () => {
    expect(defaultSelection(branches, [], branches)).toEqual(['b1', 'b2', 'b3']);
    const { registrations, unassigned } = registrationsFrom(branches, settings);
    expect(defaultSelection(branches, registrations, unassigned)).toEqual(['b3']);
  });

  it('summarises the locations a registration covers', () => {
    expect(locationsSummary(['b1', 'b2', 'b3'], branches)).toBe('All locations (3)');
    expect(locationsSummary(['b1'], branches)).toBe('Chennai');
    expect(locationsSummary(['b1'], [branches[0]])).toBe('Chennai');
    expect(locationsSummary([], branches)).toBe('No location');
  });

  it('plans adds, keeps and removes, and writes one body per branch', () => {
    const { registrations } = registrationsFrom(branches, settings);
    const plan = assignmentPlan(registrations[0], ['b1', 'b3']);
    expect(plan).toEqual({ add: ['b3'], keep: ['b1'], remove: ['b2'] });
    const patches = savePatches({ gstin: '33AAPFU0939F1ZS', ewbUsername: 'gnb' }, plan);
    expect(patches.map((p) => p.id)).toEqual(['b1', 'b3', 'b2']);
    expect(patches[2].body).toEqual({ gstin: '', transporterId: '', registeredOnGsp: false });
    expect(patches[0].body).not.toHaveProperty('ewbPassword');
  });

  it('asks for the password only when adding locations to a registration that has one', () => {
    const { registrations } = registrationsFrom(branches, settings);
    const plan = assignmentPlan(registrations[0], ['b1', 'b2', 'b3']);
    expect(needsPassword(registrations[0], plan, '')).toBe(true);
    expect(needsPassword(registrations[0], plan, 'typed')).toBe(false);
    expect(needsPassword({ ...registrations[0], hasEwbPassword: false }, plan, '')).toBe(false);
    expect(needsPassword(registrations[0], assignmentPlan(registrations[0], ['b1']), '')).toBe(
      false,
    );
  });

  it('names the locations a selection moves from another registration', () => {
    const { registrations } = registrationsFrom(branches, settings);
    expect(movedHere(['b2', 'b3'], null, registrations)).toEqual([
      { branch: branches[1], from: '33AAPFU0939F1ZS' },
    ]);
    expect(movedHere(['b2'], registrations[0], registrations)).toEqual([]);
  });
});

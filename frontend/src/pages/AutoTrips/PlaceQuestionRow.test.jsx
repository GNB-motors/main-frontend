import { beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { resolvePlace } from '../../services/PlaceService';
import PlaceQuestionRow from './PlaceQuestionRow';
import { stopLocationName } from './stopLocationName';

vi.mock('../../services/PlaceService', () => ({ resolvePlace: vi.fn() }));
const question = { id: 'stop', point: { lat: 22.5, lng: 87.3 }, tripsAffected: 11, trucks: 2 };
const row = (item = question, index = 0) => (
  <PlaceQuestionRow question={item} index={index} onSelect={() => {}} onOpen={() => {}} />
);
beforeEach(() => resolvePlace.mockReset().mockResolvedValue(null));

it('identifies an unnamed stop by city and landmark while keeping it unconfirmed', async () => {
  resolvePlace.mockResolvedValue({
    label: '150 m from Hotel Blue Moon',
    sub: 'Panagarh',
    kind: 'LANDMARK',
    source: 'LANDMARK',
  });
  render(row());
  expect(
    await screen.findByRole('button', { name: 'Review Panagarh - 150 m from Hotel Blue Moon' }),
  ).toBeVisible();
  expect(screen.getByText('Needs a name')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('keeps confirmed suggestions and never treats a distance as a city', () => {
  render(row({ ...question, suggestion: { name: 'Own depot', category: 'PLANT' } }));
  expect(screen.getByRole('button', { name: 'Review Own depot' })).toBeVisible();
  expect(stopLocationName({ label: 'Petrol pump', sub: '2 km away', source: 'MASTER' })).toBe(
    'Petrol pump',
  );
});

it('uses distinct stop numbers when no location is available', async () => {
  resolvePlace.mockResolvedValue({ label: 'Unmapped location', source: 'UNMAPPED' });
  render(row(question, 3));
  expect(screen.getByRole('button', { name: 'Review Stop 4' })).toBeVisible();
  await act(async () => {});
  expect(screen.queryByText('Unmapped location')).toBeNull();
});

it('drops an old location response when the coordinates change', async () => {
  let finish;
  resolvePlace
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce({ label: 'New town', source: 'REVERSE_GEOCODED' });
  const { rerender } = render(row());
  rerender(row({ ...question, point: { lat: 23, lng: 88 } }));
  await screen.findByRole('button', { name: 'Review New town' });
  await act(async () => finish({ label: 'Old town', source: 'REVERSE_GEOCODED' }));
  expect(screen.getByRole('button', { name: 'Review New town' })).toBeVisible();
});

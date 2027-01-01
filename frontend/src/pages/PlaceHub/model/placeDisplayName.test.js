import { expect, it } from 'vitest';
import { placeDisplayName } from './placeDisplayName';

it('puts the structured city before the nearby landmark of an unnamed place', () => {
  const place = {
    name: 'Probably a yard, near Bhadutala, Medinipur, West Bengal',
    raw: { locality: { city: 'Medinipur', near: 'Bhadutala', nearM: 1000 } },
  };
  expect(placeDisplayName(place)).toBe('Medinipur - Near Bhadutala (1.0 km)');
  expect(place.raw.name).toBeUndefined();
});
it('keeps the complete saved name after the city', () => {
  const name = 'Dalmia Cement Salbani Main Gate and Truck Loading Yard';
  expect(placeDisplayName({ name, raw: { name, address: { locality: 'Salbani' } } })).toBe(
    `Salbani - ${name}`,
  );
});
it('uses warehouse city data and does not duplicate a city-only name', () => {
  expect(
    placeDisplayName({ name: 'Central depot', raw: { name: 'Central depot', city: 'Kolkata' } }),
  ).toBe('Kolkata - Central depot');
  expect(placeDisplayName({ name: 'Kolaghat', raw: { name: 'Kolaghat', city: 'Kolaghat' } })).toBe(
    'Kolaghat',
  );
});
it('preserves a complete legacy label when there is no structured city', () => {
  expect(
    placeDisplayName({ name: 'near Bhadutala (1.0 km), Medinipur, West Bengal', raw: {} }),
  ).toBe('near Bhadutala (1.0 km), Medinipur, West Bengal');
});

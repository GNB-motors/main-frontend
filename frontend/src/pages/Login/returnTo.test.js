import { expect, it } from 'vitest';
import { loginReturnTo } from './returnTo';

it('preserves a protected deep link, including its query and hash', () => {
  const destination = '/trip-ops/eway-bills?branch=west#pending';
  expect(loginReturnTo(destination)).toBe(destination);
});

it.each([
  '//other.invalid',
  '/\\other.invalid',
  '/\n/other.invalid',
  'https://other.invalid',
  '/x/../superadmin',
  '/x/..//other.invalid',
  '/login?next=/vehicles',
])('rejects unsafe or inappropriate return destination %s', (destination) =>
  expect(loginReturnTo(destination)).toBeNull(),
);

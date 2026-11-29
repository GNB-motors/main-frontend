/**
 * Turning API errors into plain words. The backend refuses for only three
 * reasons (handoff doc §8 rule 4): tenancy/role, data integrity (a reused
 * Idempotency-Key, or someone else's newer edit → 409 with `{ yours, current }`),
 * impossible input (400). A 404 on an ops route also means "switched off for
 * this org" — the API answers 404 rather than 403 for a flag that is off.
 */
export function isConflict(error) {
  return error?.status === 409;
}

/** The server's current version from a 409, when it sent one. */
export function conflictCurrent(error) {
  return error?.body?.data?.current ?? null;
}

export function isNotFound(error) {
  return error?.status === 404;
}

export function opsErrorMessage(error) {
  if (!error) return '';
  if (error.status === 409) {
    return conflictCurrent(error)
      ? 'Someone else changed this first. Their version is shown now — check it and save again.'
      : error.body?.message ||
          'This was already saved, or is still being saved. Refresh and check.';
  }
  if (error.status === 404) return 'Not found, or not switched on for your organisation.';
  if (error.status === 403) return 'Your role cannot do this.';
  if (error.status === 400)
    return error.body?.message || error.message || 'Check the values entered.';
  if (error.isNetworkError) return 'The server could not be reached. Nothing was saved.';
  return error.body?.message || error.message || 'Something went wrong.';
}

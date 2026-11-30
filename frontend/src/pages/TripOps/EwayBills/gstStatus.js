/**
 * A branch's GST setup and pull state in plain words (handoff doc §5.3 E3–E4).
 * Shared by the E-way Bills branch strip and Settings › Locations › GST.
 * Pure; tested in gstStatus.test.js.
 */

const SETUP = {
  GSTIN_MISSING: { tone: 'warn', text: 'GSTIN missing' },
  CREDS_MISSING: { tone: 'warn', text: 'Portal login missing' },
  NOT_REGISTERED_ON_GSP: { tone: 'warn', text: 'Not registered on GSP' },
  READY: { tone: 'ok', text: 'Ready' },
};

const MISSING_WORDS = {
  gstin: 'GSTIN',
  ewbUsername: 'e-way bill portal username',
  ewbPassword: 'e-way bill portal password',
  creds: 'e-way bill portal login',
  registeredOnGsp: 'GSP registration',
};

/** `{ tone, text, missing }` for a GstBranch's `setup`. */
export function setupState(setup) {
  const known = SETUP[setup?.state];
  const missing = (setup?.missing || []).map((m) => MISSING_WORDS[m] || String(m));
  if (!known) return { tone: 'neutral', text: 'Setup not known', missing, ready: false };
  return { ...known, missing, ready: setup.state === 'READY' };
}

/** `{ tone, text }` for a GstBranch's `sync`. */
export function syncState(sync) {
  switch (sync?.status) {
    case 'OK':
      return { tone: 'ok', text: 'Pulling' };
    case 'FAILED':
      return { tone: 'bad', text: 'Last pull failed' };
    case 'AUTH_FAILED':
      return { tone: 'bad', text: 'Portal login refused' };
    case 'READY':
      return { tone: 'neutral', text: 'Not pulled yet' };
    default:
      return { tone: 'neutral', text: 'Never pulled' };
  }
}

/** What to do next for a branch, or null when it is pulling fine. */
export function nextStep(branch) {
  const setup = setupState(branch?.setup);
  if (!setup.ready) {
    return setup.missing.length
      ? `Add the ${setup.missing.join(', ')} in Settings › Locations.`
      : 'Finish the GST setup in Settings › Locations.';
  }
  if (branch?.sync?.status === 'AUTH_FAILED') {
    return 'The GST network refused this login. Save the portal username and password again.';
  }
  return null;
}

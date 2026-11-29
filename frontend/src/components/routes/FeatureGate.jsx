import React from 'react';
import { Link } from 'react-router-dom';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext.jsx';
import EmptyState from '../cluster/EmptyState';

/**
 * A page whose API answers 404 while its feature flag is off for the org.
 * The sidebar already hides it; this covers a typed or old link, which would
 * otherwise land on a raw "Not Found" or "Could not load" panel.
 */
export default function FeatureGate({ flag, name, children }) {
  const { isEnabled, ready } = useFeatureFlags();
  // An array opens the page when ANY of its flags is on (a page shared by features).
  const on = Array.isArray(flag) ? flag.some((key) => isEnabled(key)) : isEnabled(flag);
  if (!ready || on) return children;
  return (
    <EmptyState
      variant="page"
      className="min-h-[60vh]"
      title={`${name} is not switched on for your organisation`}
      hint="Ask your GNB contact to turn it on. Everything else keeps working as before."
      action={
        <Link className="btn btn--sm" to="/live-tracking">
          Back to Track
        </Link>
      }
    />
  );
}

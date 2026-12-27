import { useState } from 'react';

const KINDS = ['manual', 'plan'];

/**
 * Which of the two "Add trip" dialogs is open. ?new=manual|plan opens one on
 * arrival (/trip/new and the older "Start New Trip" buttons land here), and
 * closing it takes that out of the URL again.
 */
export default function useTripDialog(params, setParams) {
  const [kind, setKind] = useState(() => {
    const wanted = params.get('new');
    return KINDS.includes(wanted) ? wanted : null;
  });
  const change = (next) => {
    setKind(next);
    if (next || !params.has('new')) return;
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        updated.delete('new');
        return updated;
      },
      { replace: true },
    );
  };
  return [kind, change];
}

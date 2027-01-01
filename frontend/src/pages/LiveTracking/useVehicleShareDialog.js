import { useCallback, useState } from 'react';
import ApiError from '../../errors/ApiError';
import { useShareLink } from '../../hooks/useShareLink';
import copyText from './copyText.js';
import { newShareDialog, shareOptionsOf, trailWindowProblem } from './shareOptions.js';

export default function useVehicleShareDialog(showToast) {
  const { createAndCopy: createShareAndCopy, creating: shareCreating } = useShareLink();
  // Share dialog: null = closed, else the state made by newShareDialog.
  const [shareDialog, setShareDialog] = useState(null);

  // Share Page Link (kept for when universal share button is restored)
  const _handleShareAll = useCallback(() => {
    copyText(window.location.href).then(
      () => showToast('Live tracking link copied to clipboard'),
      () => showToast('Could not copy the link'),
    );
  }, [showToast]);

  // Share Vehicle Link — opens a dialog to choose what a viewer may see and how
  // long the link works, then mints a public, document-style link for this vehicle only.
  const handleShareVehicle = useCallback((v) => setShareDialog(newShareDialog(v.plate)), []);

  const submitShareLink = useCallback(() => {
    if (!shareDialog) return;
    const { plate, ttlDays } = shareDialog;
    const problem = shareDialog.show === 'TRAIL' ? trailWindowProblem(shareDialog) : null;
    if (problem) {
      setShareDialog((prev) => (prev ? { ...prev, error: problem } : prev));
      return;
    }
    createShareAndCopy(
      {
        resourceType: 'vehicle_location',
        resource: { registrationNumber: plate },
        ttlDays,
        options: shareOptionsOf(shareDialog),
      },
      {
        onDone: (url, link, { copied } = {}) => {
          setShareDialog((prev) =>
            prev
              ? { ...prev, url, error: '', noTrailPoints: link?.trailHasPoints === false }
              : prev,
          );
          showToast(
            copied ? `Public link copied · ${plate}` : `Link ready · ${plate} — copy it below`,
          );
        },
        // The server says why (for example no position in those hours): show its words.
        onError: (err) =>
          setShareDialog((prev) =>
            prev
              ? { ...prev, error: ApiError.from(err, 'Could not create the link.').displayMessage }
              : prev,
          ),
      },
    );
  }, [shareDialog, createShareAndCopy, showToast]);

  return { shareDialog, setShareDialog, shareCreating, handleShareVehicle, submitShareLink };
}

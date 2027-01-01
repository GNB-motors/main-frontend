import { useCallback, useEffect, useRef, useState } from 'react';
import { ReceiptApprovalService } from '../ReceiptApprovalService';
import { initialChatEdits, isChatRow } from './chatDraft';
import { plainActionError } from './receiptActions';
import { useReceiptApprovalActions } from './useReceiptApprovalActions';

/**
 * One open receipt: its data, what a person changed in it and the actions on it.
 * The drawer and the full page use the same one, so they never say different things.
 */
export const useReceiptReview = (draftId, { enabled = true, onUpdated } = {}) => {
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  // What a person changed, ready to be saved with the approve.
  const [edits, setEdits] = useState(null);
  // The org's vehicles, for the truck picker of a chat-import row.
  const [vehicles, setVehicles] = useState([]);
  const [vehiclesError, setVehiclesError] = useState('');

  const loadVehicles = useCallback(async () => {
    try {
      const rows = await ReceiptApprovalService.listVehicles();
      setVehicles(Array.isArray(rows) ? rows : []);
      setVehiclesError('');
    } catch (err) {
      setVehicles([]);
      setVehiclesError(
        plainActionError(err, 'We could not load the fleet list. Type the truck instead.'),
      );
    }
  }, []);

  // The receipt that is open now: a slow answer for the one before it is dropped.
  const openId = useRef(null);
  const shownId = useRef(null);
  const loadDraft = useCallback(async () => {
    if (!draftId) return;
    openId.current = draftId;
    if (shownId.current !== draftId) {
      setDraft(null);
      setEdits(null);
    }
    setLoading(true);
    setActionError('');
    try {
      const data = await ReceiptApprovalService.getDraft(draftId);
      if (openId.current !== draftId) return;
      shownId.current = data?._id ?? draftId;
      setDraft(data || null);
      setEdits(initialChatEdits(data));
      // Only a waiting chat row has a truck to pick.
      if (isChatRow(data) && data.status === 'READY') loadVehicles();
    } catch (err) {
      if (openId.current !== draftId) return;
      // Never leave another receipt on the screen under this one's error.
      setDraft((shown) => (shown?._id === draftId ? shown : null));
      setActionError(plainActionError(err, 'We could not load this receipt. Please try again.'));
    } finally {
      if (openId.current === draftId) setLoading(false);
    }
  }, [draftId, loadVehicles]);

  useEffect(() => {
    if (!enabled || !draftId) {
      openId.current = null;
      shownId.current = null;
      setDraft(null);
      setEdits(null);
      setActionError('');
      return undefined;
    }
    loadDraft();
    return () => {
      openId.current = null;
    };
  }, [enabled, draftId, loadDraft]);

  const actions = useReceiptApprovalActions({
    draft,
    edits,
    loadDraft,
    onUpdated,
    actionBusy,
    setActionBusy,
    setActionError,
  });

  // The name goes into the open receipt as it is: loading it again would drop unsaved edits.
  const nameSender = (senderPerson) => {
    setDraft((shown) => shown && { ...shown, senderPerson });
    onUpdated?.();
  };

  // Edits that leaving now would throw away. Only a waiting row can be edited.
  const unsavedEdits =
    draft?.status === 'READY' &&
    Boolean(edits) &&
    JSON.stringify(edits) !== JSON.stringify(initialChatEdits(draft));

  return {
    draft,
    loading,
    loadDraft,
    edits,
    setEdits,
    vehicles,
    vehiclesError,
    actionBusy,
    actionError,
    unsavedEdits,
    actions,
    nameSender,
  };
};

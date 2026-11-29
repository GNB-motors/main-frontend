import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../../TripOps/shared/OpsError';
import OpsSkeleton from '../../TripOps/shared/OpsSkeleton';
import { opsErrorMessage } from '../../TripOps/shared/opsErrors';
import LocationGstForm from './LocationGstForm';
import GstLiveStatus from './GstLiveStatus';
import '../../TripOps/shared/tripOps.css';
import './locationGst.css';

/**
 * Edit one branch's GST registration: GET then PATCH /api/branches/:id/gst
 * (existing routes). The live setup and pull state [20] shows below the form
 * when the GST integration is on for the org.
 */
export default function LocationGstDialog({ branch, gstOn, onClose, onSaved }) {
  const settings = useApi((signal) => TripOpsService.branchGst(branch._id, signal), [branch._id], {
    scopeKey: `branch-gst:${branch._id}`,
  });
  const live = useApi(
    (signal) => TripOpsService.gstBranchStatus(branch._id, signal),
    [branch._id],
    {
      enabled: gstOn,
      scopeKey: `branch-gst-status:${branch._id}`,
    },
  );
  const save = useMutation((payload) => TripOpsService.saveBranchGst(payload));

  const submit = async (body) => {
    try {
      await save.mutate({ id: branch._id, ...body });
      toast.success(`GST settings saved for ${branch.name}`);
      onSaved?.();
      onClose();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !save.loading && onClose()}>
      <DialogContent className="max-w-lg p-0">
        <DialogHeader>
          <DialogTitle>GST for {branch.name}</DialogTitle>
          <DialogDescription>
            E-way bills are pulled for this GSTIN when your customers name it as transporter. Every
            branch that shares the GSTIN sees those bills.
          </DialogDescription>
        </DialogHeader>
        {settings.loading && !settings.data ? (
          <div className="lgst-body">
            <OpsSkeleton rows={4} />
          </div>
        ) : settings.error ? (
          <div className="lgst-body">
            <OpsError error={settings.error} onRetry={settings.refetch} />
          </div>
        ) : (
          <LocationGstForm
            key={branch._id}
            settings={settings.data}
            busy={save.loading}
            onSubmit={submit}
            onCancel={onClose}
          >
            {gstOn ? (
              <GstLiveStatus
                status={live.data?.branch || null}
                loading={live.loading}
                error={live.error}
              />
            ) : null}
          </LocationGstForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

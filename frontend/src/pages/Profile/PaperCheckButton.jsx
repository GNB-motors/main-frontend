import { CheckCircle2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { useMutation } from '../../hooks/useMutation';
import { PaperFilesService } from '../../services/PaperFilesService';

/** "I looked at this paper and it is right." Only this makes a paper "Verified". */
export default function PaperCheckButton({ vehicleId, paper, onChecked }) {
  const { mutate, loading } = useMutation((isVerified) =>
    PaperFilesService.setVehiclePaperChecked(vehicleId, paper.id, isVerified),
  );
  const toggle = async () => {
    try {
      const saved = await mutate(!paper.isVerified);
      if (saved) onChecked(Boolean(saved.isVerified));
    } catch (error) {
      toast.error(error?.message || 'This was not saved. Please try again.');
    }
  };
  return (
    <button
      type="button"
      className={`v-dash-action-btn v-dash-action-btn--${paper.isVerified ? 'ghost' : 'primary'}`}
      disabled={loading}
      onClick={toggle}
    >
      <CheckCircle2 size={14} aria-hidden="true" />
      <span>
        {loading ? 'Saving…' : paper.isVerified ? 'Take back "Verified"' : 'Mark as verified'}
      </span>
    </button>
  );
}

import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/** The round back button of the documents pages. */
export default function BackToVehicles() {
  const navigate = useNavigate();
  return (
    <button
      className="v-dash-back"
      type="button"
      aria-label="Back to Vehicles"
      title="Back to Vehicles"
      onClick={() => navigate('/vehicles')}
    >
      <ArrowLeft size={18} aria-hidden="true" />
    </button>
  );
}

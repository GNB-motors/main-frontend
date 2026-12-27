import { useNavigate } from 'react-router-dom';
import { useMutation } from '@/hooks/useMutation';
import VehicleListService from '@/pages/Profile/VehicleListService';
import { getProfileField } from '@/utils/session';

/**
 * Opens a truck in the vehicle editor, the same page the Vehicles list opens.
 *
 * The editor saves every field it shows, so it needs the full record of the
 * list: opened with the few fields of this page it would clear the rest. If the
 * truck cannot be found the Vehicles list opens instead of a dead end.
 */
export default function useOpenVehicleEditor() {
  const navigate = useNavigate();
  const { mutate, loading } = useMutation(async (reg) => {
    const { data } = await VehicleListService.getPage({
      businessRefId: getProfileField('business_ref_id') || null,
      search: reg,
      limit: 10,
    });
    return data.find((row) => (row.registration_no || row.registrationNumber) === reg) || null;
  });

  const openVehicle = async (reg) => {
    const found = await mutate(reg).catch(() => null);
    if (found) navigate('/vehicles/add', { state: { editingVehicle: found } });
    else navigate('/vehicles');
  };

  return { openVehicle, opening: loading };
}

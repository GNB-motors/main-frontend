import { vehicleDetailGroups } from './vehicleDetails';
import useOpenVehicleEditor from './useOpenVehicleEditor';

/** Vehicle, registration and tracking device: every recorded fact, once. */
export default function VehicleDetailsSection({ profile, reg }) {
  const { openVehicle, opening } = useOpenVehicleEditor();
  const canEdit = Boolean(profile.fleetMaster);
  return (
    <div className="vhcard-details">
      {vehicleDetailGroups(profile, reg).map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <dl>
            {group.rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {value ?? 'Not set'}
                  {value == null && canEdit ? (
                    <>
                      {' · '}
                      <button type="button" disabled={opening} onClick={() => openVehicle(reg)}>
                        {opening ? 'Opening…' : 'Edit'}
                      </button>
                    </>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

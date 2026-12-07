import { MapPin } from 'lucide-react';
import OpsPill from '../../TripOps/shared/OpsPill';
import { syncState } from '../../TripOps/EwayBills/gstStatus';
import { locationsSummary } from './gstRegistrations';
import './locationGst.css';

/**
 * One row per GST registration: the GSTIN, its portal login, whether it is on
 * the GSP and how the last pull went, and the locations it covers with the
 * Assign button that opens the locations panel.
 */
export default function GstRegistrationsTable({
  registrations,
  branches,
  liveById,
  onAssign,
  onEdit,
}) {
  return (
    <div className="tops-table-wrap">
      <table className="tops-table lgst-table">
        <thead>
          <tr>
            <th>GST registration</th>
            <th>Portal login</th>
            <th>Status</th>
            <th>Locations</th>
            <th>
              <span className="sr-only">Edit</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {registrations.map((reg) => {
            const ids = reg.branches.map((b) => String(b._id));
            const live = reg.branches.map((b) => liveById.get(String(b._id))).find(Boolean);
            const pull = live ? syncState(live.sync) : null;
            return (
              <tr key={reg.key}>
                <td>
                  <span className="lgst-gstin">{reg.gstin}</span>
                  <span className="lgst-sub">State code {reg.gstin.slice(0, 2)}</span>
                </td>
                <td>
                  {reg.ewbUsername ? (
                    reg.ewbUsername
                  ) : (
                    <span className="tops-missing">No username</span>
                  )}
                  <span className="lgst-sub">
                    {reg.hasEwbPassword ? 'Password saved' : 'No password saved'}
                  </span>
                </td>
                <td>
                  <span className="lgst-pills">
                    <OpsPill small tone={reg.registeredOnGsp ? 'ok' : 'warn'}>
                      {reg.registeredOnGsp ? 'On the GSP' : 'Not on the GSP yet'}
                    </OpsPill>
                    {pull ? (
                      <OpsPill small tone={pull.tone}>
                        {pull.text}
                      </OpsPill>
                    ) : null}
                  </span>
                </td>
                <td>
                  <span className="lgst-locations">
                    <span>{locationsSummary(ids, branches)}</span>
                    <button
                      type="button"
                      className="tops-btn tops-btn--tinted tops-btn--sm"
                      aria-label={`Assign locations to ${reg.gstin}`}
                      onClick={() => onAssign(reg)}
                    >
                      <MapPin size={15} aria-hidden="true" />
                      Assign
                    </button>
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="tops-link"
                    aria-label={`Edit GST registration ${reg.gstin}`}
                    onClick={() => onEdit(reg)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

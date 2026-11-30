import OpsCard from '../shared/OpsCard';
import OpsRows from '../shared/OpsRows';
import { FREIGHT_TERMS, LR_TERMS, PARTY_ROLES } from './partiesForm';

function partyText(party) {
  if (!party?.name && !party?.gstin) return null;
  return [party.name, party.gstin].filter(Boolean).join(' · ');
}

function termText(list, value) {
  return (list.find(([v]) => v === value) || [null, null])[1];
}

/** Who is who on one load; one action: edit. */
export default function PartiesCard({ load, canEdit, onEdit }) {
  const parties = load?.parties || {};
  const owner =
    parties.truckOwner?.kind === 'HIRED'
      ? `Hired${parties.truckOwner.name ? ` · ${parties.truckOwner.name}` : ''}`
      : parties.truckOwner?.kind === 'OWN'
        ? 'Our truck'
        : null;
  return (
    <OpsCard
      title="Parties"
      actions={
        canEdit ? (
          <button type="button" className="tops-link" onClick={onEdit}>
            Edit →
          </button>
        ) : null
      }
    >
      <OpsRows
        rows={[
          ...PARTY_ROLES.map(([role, label]) => ({
            label,
            value: partyText(parties[role]),
            missing: 'Not set',
          })),
          { label: 'Truck owner', value: owner, missing: 'Not set' },
          {
            label: 'Freight terms',
            value: termText(FREIGHT_TERMS, parties.freightTerms),
            missing: 'Not set',
          },
          { label: 'LR terms', value: termText(LR_TERMS, parties.lrTerms), missing: 'Not set' },
        ]}
      />
    </OpsCard>
  );
}

import { toast } from 'react-toastify';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsPill from '../shared/OpsPill';
import OpsRows from '../shared/OpsRows';
import { dayTime, measured, qtyText, shortageText, words } from '../shared/opsFormat';
import { opsErrorMessage } from '../shared/opsErrors';
import { loadStatus, rateSourceText, rateText } from './loadText';
import LoadFigure from './LoadFigure';
import './tripDetail.css';

/**
 * One load on the trip: loaded, delivered, shortage or gain, freight with its
 * basis, the rate and where it came from, the parties and the POD. Nothing
 * unknown reads 0; a gain is shown as a gain.
 */
export default function LoadCard({ load, label, canEdit, onEdit, onPod, onChanged }) {
  const unlinkM = useOpsMutation(TripOpsService.unlinkLoad);
  const status = loadStatus(load);
  const shortage = shortageText(load.shortage);
  const freight = measured(load.freight);
  const linkedBy = load.trip?.linkedBy === 'USER' ? 'linked by a person' : 'linked automatically';

  async function unlink() {
    try {
      await unlinkM.mutate({ id: load._id, rev: load.rev });
      toast.success('Load taken off this trip. It is in the unlinked loads list now.');
      onChanged();
    } catch (error) {
      toast.error(opsErrorMessage(error));
      onChanged();
    }
  }

  return (
    <OpsCard
      title={
        <span className="tdx-load-head">
          {label}
          <OpsPill tone={status.tone} small>
            {status.text}
          </OpsPill>
          {load.billed?.changedAfterBilling ? (
            <OpsPill tone="warn" small>
              Changed after billing
            </OpsPill>
          ) : null}
          {load.vehicleNotInFleet ? (
            <OpsPill small title="Hired or market truck, tracked by its registration">
              Not in fleet
            </OpsPill>
          ) : null}
        </span>
      }
      actions={
        canEdit ? (
          <>
            <button type="button" className="tops-link" onClick={() => onEdit(load)}>
              Edit
            </button>
            <button type="button" className="tops-link" onClick={() => onPod(load)}>
              {load.pod?.receivedAt ? 'Edit POD' : 'Record POD'}
            </button>
          </>
        ) : null
      }
    >
      <div className="tdx-load-figures">
        <LoadFigure
          label="Loaded"
          text={qtyText(load.loaded)}
          unknown={load.loaded?.qty == null}
          note={load.loaded?.source ? words(load.loaded.source) : 'Not recorded'}
        />
        <LoadFigure
          label="Delivered"
          text={qtyText(load.delivered)}
          unknown={load.delivered?.qty == null}
          note={load.delivered?.source ? words(load.delivered.source) : 'Not recorded'}
        />
        <LoadFigure
          label={shortage.tone === 'info' ? 'Gain' : 'Shortage'}
          text={shortage.text}
          unknown={shortage.text === '—'}
          note={shortage.why}
        />
        <LoadFigure
          label="Freight"
          text={freight.text}
          unknown={freight.unknown}
          estimated={freight.estimated}
          note={
            freight.unknown
              ? freight.why
              : load.freight?.frozen
                ? 'Frozen at billing'
                : freight.basisText
          }
        />
      </div>
      <div className="tdx-fields">
        <OpsRows
          rows={[
            { label: 'Truck', value: load.vehicleRegRaw || load.vehicleReg, mono: true },
            { label: 'Material', value: load.material?.text || load.material?.tag?.label },
            {
              label: 'Route',
              value:
                load.origin || load.destination
                  ? `${load.origin || 'From not recorded'} → ${load.destination || 'To not recorded'}`
                  : null,
            },
          ]}
        />
        <OpsRows
          rows={[
            {
              label: 'Freight payer',
              value: load.parties?.freightPayer?.name,
              missing: 'Not set',
            },
            {
              label: 'Rate',
              value: rateText(load.rate)
                ? [rateText(load.rate), rateSourceText(load.rate)].filter(Boolean).join(' · ')
                : null,
              missing: 'No rate yet',
            },
            {
              label: 'POD',
              value: load.pod?.receivedAt ? `Received ${dayTime(load.pod.receivedAt)}` : null,
              missing: 'Not received',
            },
          ]}
        />
      </div>
      {load.trip?.autoTripKey ? (
        <p className="tops-stat-note">
          On this trip, {linkedBy}
          {load.trip.linkedBy === 'AUTO' && load.trip.confidence != null
            ? ` (${Math.round(Number(load.trip.confidence) * 100)}% sure)`
            : ''}
          .{' '}
          {canEdit ? (
            <button type="button" className="tops-link" disabled={unlinkM.loading} onClick={unlink}>
              Take off this trip
            </button>
          ) : null}
        </p>
      ) : null}
    </OpsCard>
  );
}

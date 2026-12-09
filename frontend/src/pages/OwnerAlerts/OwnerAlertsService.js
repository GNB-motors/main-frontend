import { getInbox, acknowledgeItem, acknowledgeAll } from '../../services/AlertInboxService';
import { inboxAlertFeed } from '../AlertInbox/inboxAlertFeed';

// Adapter for digest and tracking consumers of the consolidated alert feed.
export const OwnerAlertsService = {
  getAlerts: async (params = {}, signal) =>
    inboxAlertFeed(await getInbox({ status: 'ALL', signal }), params),
  acknowledgeAlert: acknowledgeItem,
  acknowledgeAllAlerts: acknowledgeAll,
};

export const ALERT_TYPE_LABELS = {
  THEFT_CORROBORATED: 'Matching fuel-loss signals — review',
  FUEL_GAUGE_FAULT: 'Fuel sensor needs checking',
  FUEL_PARKED_LEVEL_DROP: 'Fuel level fell while parked',
  DRIVER_LOCATION_MISMATCH: 'Driver assignment to check',
  TYRE_REPLACEMENT_DUE: 'Tyre replacement due',
  IALERT_REAUTH_REQUIRED: 'Reconnect iALERT',
  IALERT_RELINK_DUE: 'iALERT connection expiring',
  IALERT_SUBSCRIPTION_EXPIRED: 'iALERT plan expired',
  IALERT_SUBSCRIPTION_EXPIRING: 'iALERT plan expiring',
  FUEL_SIPHON_SUSPECTED: 'Fuel loss — please review',
  FUEL_DATA_REVIEW: 'Fuel data review',
  REFUEL_ESTIMATED: 'Refuel estimated',
  ADBLUE_BALANCE_FLAG: 'AdBlue balance — please review',
  IDLING_BURN_HIGH: 'High idling burn',
  EV_LOW_SOC: 'EV low charge',
  FLEETEDGE_SUBSCRIPTION_EXPIRING: 'Subscription expiring',
  FLEETEDGE_SUBSCRIPTION_EXPIRED: 'Subscription expired',
  FLEETEDGE_ALERT_REFUEL: 'FleetEdge refuel alert',
  FLEETEDGE_ALERT_FUEL_DRAIN: 'FleetEdge fuel drain alert',
  FLEETEDGE_ALERT_GEOFENCE_ENTERED: 'Geofence entered',
  FLEETEDGE_ALERT_GEOFENCE_EXITED: 'Geofence exited',
  FLEETEDGE_ALERT_OVERSPEED: 'Overspeed alert',
  FLEETEDGE_REAUTH_REQUIRED: 'FleetEdge re-auth needed',
  FLEETEDGE_RELINK_DUE: 'FleetEdge re-link due',
  // Trip Economics (movement) alerts
  DEVIATION_DETECTED: 'Deviation detected',
  DEVIATION_IN_PROGRESS: 'Deviation in progress',
  WATCHED_PLACE_VISIT: 'Watched place visit',
  UNAPPROVED_SERVICE_VISIT: 'Unapproved service visit',
  RECONCILE_GAP: 'Fuel reconcile gap',
};

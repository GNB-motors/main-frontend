import { placeTypeIcon } from '../../../utils/placeTypeIcon.js';

/**
 * One look per place type, shared by the pins, the areas, the list cards, the
 * legend and the answer chips, so a pump looks like a pump everywhere.
 *
 * The colour says the group, the icon says the exact type. The colours keep
 * away from red, amber and green, which mean risk, fuel drops and confirmed,
 * and they can be seen on the light and on the dark map. They are plain hex
 * because Google Maps cannot read a CSS variable; `token` names the colour of
 * styles/redesign/tokens.css it has to be equal to (tested).
 * Labels live in model/siteVocabulary.js so they stay testable without React.
 */
export const PLACE_GROUP = {
  work: { color: '#2f6bea', token: '--rd-pl-plant' },
  storage: { color: '#b13cc0', token: '--rd-pl-warehouse' },
  fuel: { color: '#0ea5e9', token: '--rd-pl-pump' },
  roadside: { color: '#0d8577', token: '--rd-pl-parking' },
  // The same grey as the toll layer: it draws the same booths.
  toll: { color: '#6b7280', token: '--rd-pl-toll' },
  unknown: { color: '#7c8698', token: null },
};

const GROUP_OF_TYPE = {
  LOADING: 'work',
  UNLOADING: 'work',
  PLANT: 'work',
  WAREHOUSE: 'storage',
  YARD: 'storage',
  FUEL_PUMP: 'fuel',
  PARKING: 'roadside',
  VEHICLE_HABIT: 'roadside',
  DHABA: 'roadside',
  WORKSHOP: 'roadside',
  SERVICE: 'roadside',
  CHECKPOST: 'roadside',
  TOLL: 'toll',
};

export default function typeStyle(type) {
  const { color } = PLACE_GROUP[GROUP_OF_TYPE[type] || 'unknown'];
  return { color, Icon: placeTypeIcon(type) };
}

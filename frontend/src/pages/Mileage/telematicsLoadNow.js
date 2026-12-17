import { humanDate, humanDateTime } from './mileageDates';

const STATES = {
  AT_PICKUP: { label: 'At pickup', tone: 'neutral', prefix: '' },
  LOADED: { label: 'Loaded', tone: 'info', prefix: 'from ' },
  AT_DROP: { label: 'At drop', tone: 'neutral', prefix: '' },
  EMPTY: { label: 'Empty', tone: 'neutral', prefix: 'after ' },
  // The trip engine missed the drop: a person should look, so not "loaded".
  NO_DROP_FOUND: { label: 'Drop not found', tone: 'warn', prefix: 'from ' },
};

/** A truck's "Now" cell: the state, its tone, since when, and where. */
export default function telematicsLoadNow(row, now = new Date()) {
  if (row && row.hasData === false) {
    const since = humanDate(row.lastSeenAt, now);
    return {
      label: 'No tracker data',
      tone: 'bad',
      when: since ? `since ${since}` : 'never reported',
      place: null,
    };
  }
  const load = row?.currentLoad;
  const state = STATES[load?.state];
  if (!state) return { label: 'No trip', tone: 'neutral', when: null, place: null };
  const at = humanDateTime(load.since, now);
  return {
    label: state.label,
    tone: state.tone,
    when: at ? `${load.state === 'NO_DROP_FOUND' ? 'left' : 'since'} ${at}` : null,
    place: load.place ? `${state.prefix}${load.place}` : null,
  };
}

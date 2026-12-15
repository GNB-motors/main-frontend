/**
 * Formatting for Trip Operations screens. Pure; tested in opsFormat.test.js.
 *
 * Two rules from the handoff doc and the design skill hold everywhere here:
 *  - unknown is never 0: a missing value reads `—` with the reason, and a
 *    `measured` value `{ value, basis, missing }` says ACTUAL / ESTIMATED /
 *    UNKNOWN out loud;
 *  - enums become words (`IN_TRANSIT` → "In transit"), sentence case.
 */
import { formatINR, formatNum, timeAgo } from '../../../utils/formatters';

const IST = 'Asia/Kolkata';

/** `AT_WORKSHOP` → "At workshop"; null → ''. */
export function words(value) {
  if (value == null || value === '') return '';
  const text = String(value).replace(/_/g, ' ').toLowerCase().trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The last segment of a tag path, as words: `COST/TOLL/FASTAG` → "Fastag". Prefer the tag's label. */
export function tagText(tag) {
  if (!tag) return '';
  if (tag.label) return tag.label;
  const path = String(tag.path || '');
  return words(path.split('/').pop());
}

export function isKnown(value) {
  return value != null && value !== '' && Number.isFinite(Number(value));
}

/** ₹ with Indian grouping, or `—`. Negative amounts read as "−₹1,200". */
export function inr(value) {
  if (!isKnown(value)) return '—';
  const n = Number(value);
  return n < 0 ? `−${formatINR(-n)}` : formatINR(n);
}

const BASIS_WORDS = {
  ACTUAL: 'Actual',
  ESTIMATED: 'Estimated',
  PARTIAL: 'At least',
  UNKNOWN: 'Unknown',
  PEER_ESTIMATE: 'Peer estimate',
  DEFAULT: 'Default',
};

/**
 * A `measured` object as `{ text, basis, basisText, unknown, estimated, partial, why }`.
 * `format` turns the number into text (₹ by default).
 * A PARTIAL value is a lower bound, not an estimate: it reads "≥ ₹1,200" and says
 * what it left out ("Not counted: 3 tolls not priced").
 */
export function measured(m, format = inr) {
  const basis = m?.basis || (isKnown(m?.value) ? 'ACTUAL' : 'UNKNOWN');
  const unknown = basis === 'UNKNOWN' || !isKnown(m?.value);
  const missing = Array.isArray(m?.missing) ? m.missing.filter(Boolean) : [];
  const partial = !unknown && basis === 'PARTIAL';
  const value = unknown ? '—' : format(Number(m.value));
  return {
    value: unknown ? null : Number(m.value),
    text: partial ? `≥ ${value}` : value,
    basis: unknown ? 'UNKNOWN' : basis,
    basisText: BASIS_WORDS[unknown ? 'UNKNOWN' : basis] || words(basis),
    unknown,
    estimated: !unknown && !partial && basis !== 'ACTUAL',
    partial,
    why: unknown
      ? missing.length
        ? `Missing: ${missing.join(', ')}`
        : 'Not recorded'
      : missing.length
        ? `Not counted: ${missing.join(', ')}`
        : m?.source || null,
  };
}

/** `{ qty, unit, unitRaw }` → "24.5 MT"; an unmapped unit keeps its raw text; none → `—`. */
export function qtyText(q) {
  if (!q || !isKnown(q.qty)) return '—';
  const unit = q.unit || q.unitRaw || '';
  return `${formatNum(Number(q.qty), { decimals: 2 })}${unit ? ` ${unit}` : ''}`;
}

/** Shortage or gain from the server's `{ shortage, gain, unit, reason }`. */
export function shortageText(s) {
  if (!s) return { text: '—', tone: 'neutral', why: 'Not worked out' };
  if (isKnown(s.gain)) {
    return {
      text: `+${formatNum(s.gain, { decimals: 2 })} ${s.unit || ''}`.trim(),
      tone: 'info',
      why: 'Gain: more delivered than loaded',
    };
  }
  if (isKnown(s.shortage)) {
    const tone = Number(s.shortage) > 0 ? 'warn' : 'ok';
    return {
      text: `${formatNum(s.shortage, { decimals: 2 })} ${s.unit || ''}`.trim(),
      tone,
      why: null,
    };
  }
  return { text: '—', tone: 'neutral', why: s.reason ? words(s.reason) : 'Not worked out' };
}

/** "17 Nov" in IST; `—` when missing or not a date. */
export function day(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
}

/** "17 Nov, 14:05" in IST. */
export function dayTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: IST,
  });
}

/** "3h ago"; `—` when missing. */
export function ago(value) {
  return value ? timeAgo(value) : '—';
}

/** Hours as "2 d 4 h" / "5 h 20 m" / "40 m". */
export function hoursText(hours) {
  if (!isKnown(hours)) return '—';
  const totalMin = Math.max(0, Math.round(Number(hours) * 60));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} m`;
  return `${m} m`;
}

/** Hours between two instants (to = now when open). */
export function hoursBetween(from, to = Date.now()) {
  if (!from) return null;
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.max(0, (b - a) / 3600000);
}

/** A date input value (YYYY-MM-DD) in IST for `value`, today by default. */
export function dateInput(value = new Date()) {
  const d = new Date(value);
  return new Date(d.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
}

/** A datetime-local input value in IST. */
export function dateTimeInput(value = new Date()) {
  const d = new Date(value);
  return new Date(d.getTime() + 5.5 * 3600000).toISOString().slice(0, 16);
}

/** A datetime-local value (IST wall clock) → ISO instant. */
export function fromDateTimeInput(local) {
  if (!local) return null;
  const d = new Date(`${local}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

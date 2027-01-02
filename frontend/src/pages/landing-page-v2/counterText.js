/**
 * Text of a count-up metric (<span data-count="1240" data-suffix=" vehicles">)
 * at a given value: (1240, { suffix: ' vehicles' }) → "1,240 vehicles".
 *
 * The markup carries the finished value, because that is what the prerendered
 * HTML, crawlers and a visitor without scripts read. GnbPage puts a counter
 * back on its resting text when it takes over and counts up once the counter
 * scrolls into view, so what a visitor watches is unchanged.
 */
export default function counterText(value, { prefix = '', suffix = '' } = {}) {
  return `${prefix}${Math.round(value).toLocaleString('en-IN')}${suffix}`;
}

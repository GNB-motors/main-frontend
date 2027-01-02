import counterText from './counterText.js';

/** The text a counter rests on before it has counted: zero, with its prefix and suffix. */
export default function restingCounterText(el) {
  return counterText(0, {
    prefix: el.getAttribute('data-prefix') || '',
    suffix: el.getAttribute('data-suffix') || '',
  });
}

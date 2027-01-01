/**
 * The controls every map starts with: only the plain zoom buttons.
 *
 * Google shows its own set by default and adds to it over time. Its camera
 * control (arrows with a second + and -) came that way and stood next to our
 * zoom buttons. Everything is off here, so a map only shows what it asks for.
 */
export const BASE_MAP_OPTIONS = Object.freeze({
  disableDefaultUI: true,
  zoomControl: true,
});

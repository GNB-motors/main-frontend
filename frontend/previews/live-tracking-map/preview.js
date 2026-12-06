import { NavigationControl } from 'maplibre-gl';
import {
  fetchBasemapStyle,
  trackingBasemapStyle,
  TrackingBasemapRenderer,
} from '../../src/pages/LiveTracking/basemap/renderer.js';

const status = document.querySelector('#status');
const buttons = document.querySelectorAll('[data-mode]');

async function showPreview() {
  const style = await fetchBasemapStyle(AbortSignal.timeout(15000));
  const map = new TrackingBasemapRenderer({
    container: 'map',
    center: [86.3, 23.55],
    zoom: 6.7,
    maxZoom: 9,
    style: trackingBasemapStyle(style, false),
  });
  map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
  map.on('error', ({ error }) => {
    status.hidden = false;
    status.textContent = `Some map data could not load. ${error?.message ?? ''}`;
  });
  map.once('idle', () => {
    if (status.textContent === 'Loading map…') status.hidden = true;
    for (const button of buttons) button.disabled = false;
  });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const satellite = button.dataset.mode === 'satellite';
      map.setStyle(trackingBasemapStyle(style, satellite));
      for (const candidate of buttons)
        candidate.setAttribute('aria-pressed', String(candidate === button));
    });
  }
}

showPreview().catch((error) => {
  status.textContent = error.message;
});

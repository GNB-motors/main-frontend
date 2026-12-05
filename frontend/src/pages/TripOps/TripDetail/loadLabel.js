/** "Load 2 · Coal" — the name a load goes by on this page. */
export default function loadLabel(loads, load) {
  const index = (loads || []).findIndex((l) => l._id === load?._id);
  const name = index >= 0 ? `Load ${index + 1}` : 'Load';
  return load?.material?.text ? `${name} · ${load.material.text}` : name;
}

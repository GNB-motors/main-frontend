import { useState } from 'react';
import { toast } from 'react-toastify';
import useApi from '../../hooks/useApi';
import { SettingsService } from './SettingsService';
import { Card, LoadError, SectionHead, Skeleton } from './settingsAtoms';

// The last band is open-ended ("70+"); its stored max is a large sentinel.
const TOP = 999;
const MAX_BANDS = 12;

const edgesOf = (bands) =>
  Array.isArray(bands) && bands.length > 1 ? bands.slice(0, -1).map((b) => b.maxKmh) : [];
const topOf = (bands) =>
  Array.isArray(bands) && bands.length ? bands[bands.length - 1].maxKmh : TOP;

/** A sorted list of boundary speeds + a top → contiguous bands the API wants. */
const bandsFromEdges = (edges, top) => {
  const out = [];
  let prev = 0;
  for (const e of edges) {
    out.push({ minKmh: prev, maxKmh: Number(e) });
    prev = Number(e);
  }
  out.push({ minKmh: prev, maxKmh: top });
  return out;
};

const bandLabel = (b, top) =>
  b.maxKmh >= top ? `${b.minKmh}+ km/h` : `${b.minKmh}–${b.maxKmh} km/h`;

/**
 * Org optimal-speed bands: the average-speed buckets the optimal-band analysis
 * groups each truck's fuel windows into. The owner edits the boundary speeds
 * between bands; the first band starts at 0 and the last is open-ended. The
 * bands take effect on the next nightly sweep.
 */
export const OptimalSpeedBandsSetting = ({ canEdit }) => {
  const { data, error, refetch } = useApi(
    (signal) => SettingsService.getOptimalSpeedSettings({ signal }),
    [],
  );
  // What the last save returned; until then the loaded settings are the truth.
  const [savedNow, setSavedNow] = useState(null);
  const current = savedNow ?? data;
  const bands = current?.speedBandsKmh ?? null;
  const source = current?.speedBandsSource ?? null;
  const top = topOf(bands);

  const [draft, setDraft] = useState(null);
  const edges = draft ?? (bands ? edgesOf(bands) : []);
  const [saving, setSaving] = useState(false);

  const setEdge = (i, v) => setDraft(edges.map((e, j) => (j === i ? v : e)));
  const addEdge = () => setDraft([...edges, '']);
  const removeEdge = (i) => setDraft(edges.filter((_, j) => j !== i));

  const nums = edges.map(Number);
  const valid =
    edges.length >= 1 &&
    edges.length <= MAX_BANDS - 1 &&
    nums.every((n) => Number.isInteger(n) && n > 0 && n < top) &&
    nums.every((n, i) => i === 0 || n > nums[i - 1]);
  const preview = valid ? bandsFromEdges(nums, top) : null;

  const save = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      const res = await SettingsService.updateOptimalSpeedBands(bandsFromEdges(nums, top));
      setSavedNow(res);
      setDraft(null);
      toast.success('Speed bands saved. They apply on the next nightly run.');
    } catch (err) {
      toast.error(err?.message || 'Could not save the speed bands.');
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    try {
      const res = await SettingsService.updateOptimalSpeedBands(null);
      setSavedNow(res);
      setDraft(null);
      toast.success('Back to the default speed bands.');
    } catch (err) {
      toast.error(err?.message || 'Could not reset the speed bands.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <SectionHead
        id="stx-sec-optimal-speed"
        title="Optimal speed"
        desc="The average-speed bands we group each truck's fuel windows into to find the speed it burns the least on. Changes apply on the next nightly run."
      />
      <Card title="Speed bands">
        {bands == null && error ? (
          <LoadError message="Could not load the speed bands." onRetry={refetch} />
        ) : bands == null ? (
          <Skeleton rows={3} />
        ) : canEdit ? (
          <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="stx-hint">
              Each band runs from the one before it. The first starts at 0 km/h and the last is
              open-ended. Enter the boundary speeds between bands.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {edges.map((e, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="stx-label" style={{ minWidth: 92 }}>
                    Boundary {i + 1}
                  </span>
                  <div className="stx-input-unit">
                    <input
                      type="number"
                      min={1}
                      max={top - 1}
                      step={1}
                      value={e}
                      aria-label={`Band boundary ${i + 1} in km per hour`}
                      onChange={(ev) => setEdge(i, ev.target.value)}
                      className="stx-input stx-input--num"
                    />
                    <span>km/h</span>
                  </div>
                  <button
                    type="button"
                    className="stx-btn"
                    onClick={() => removeEdge(i)}
                    aria-label={`Remove boundary ${i + 1}`}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            {edges.length < MAX_BANDS - 1 ? (
              <button type="button" className="stx-btn" onClick={addEdge}>
                Add a band
              </button>
            ) : null}
            {preview ? (
              <div className="stx-used-by">
                <span className="stx-used-by-label">Bands</span>
                {preview.map((b) => (
                  <span key={`${b.minKmh}-${b.maxKmh}`} className="stx-chip">
                    {bandLabel(b, top)}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="stx-inline-form">
              <button
                type="submit"
                disabled={!valid || saving}
                className="stx-btn stx-btn--primary"
              >
                Save
              </button>
              {source === 'ORG' ? (
                <button type="button" className="stx-btn" disabled={saving} onClick={reset}>
                  Reset to default
                </button>
              ) : null}
              {!valid ? (
                <span className="stx-field-error">
                  Boundaries must rise, each a whole number between 1 and {top - 1}, with 1 to{' '}
                  {MAX_BANDS - 1} of them.
                </span>
              ) : null}
            </div>
          </form>
        ) : (
          <div className="stx-readonly">
            <p>Ask an owner or manager to change the speed bands.</p>
            <div className="stx-used-by">
              <span className="stx-used-by-label">Bands</span>
              {(bands || []).map((b) => (
                <span key={`${b.minKmh}-${b.maxKmh}`} className="stx-chip">
                  {bandLabel(b, top)}
                </span>
              ))}
            </div>
          </div>
        )}
        {bands != null && source === 'DEFAULT' ? (
          <p className="stx-hint">
            <span className="stx-badge">Default</span>
            Nobody in your organisation has changed these yet.
          </p>
        ) : null}
      </Card>
    </>
  );
};

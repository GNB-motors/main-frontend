import { useState } from 'react';
import { ShareService } from '../../services/ShareService';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { formatInIST } from '../../utils/dateUtils';
import copyText from './copyText.js';
import { sharedText } from './shareOptions.js';

/** The links of this truck that anyone can still open, each with "Turn off". */
export default function ActiveShareLinks({ plate, createdUrl, showToast }) {
  // Reads again when a link was made, so the new one is in the list.
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      ShareService.listShareLinks(
        { resourceType: 'vehicle_location', registrationNumber: plate, active: true },
        { signal },
      ),
    [plate, createdUrl],
  );
  const [turningOff, setTurningOff] = useState(null);
  const { mutate: revoke } = useMutation((token) => ShareService.revokeShareLink(token));

  const turnOff = async (token) => {
    setTurningOff(token);
    try {
      await revoke(token);
      showToast('Link turned off');
      refetch();
    } catch {
      showToast('Could not turn off the link');
    } finally {
      setTurningOff(null);
    }
  };

  const copy = (url) =>
    copyText(url).then(
      () => showToast('Link copied'),
      () => showToast('Could not copy the link'),
    );

  if (error) {
    return (
      <div className="sharedlg-active">
        <span className="sharedlg-label">Active links</span>
        <p className="sharedlg-note">
          The active links could not be loaded.{' '}
          <button type="button" className="sharedlg-textbtn" onClick={() => refetch()}>
            Try again
          </button>
        </p>
      </div>
    );
  }
  if (loading && !data) {
    return (
      <div className="sharedlg-active">
        <span className="sharedlg-label">Active links</span>
        <p className="sharedlg-note">Loading…</p>
      </div>
    );
  }

  const links = data || [];
  return (
    <div className="sharedlg-active">
      <span className="sharedlg-label">Active links{links.length ? ` (${links.length})` : ''}</span>
      {links.length === 0 ? (
        <p className="sharedlg-note">No active link for this truck.</p>
      ) : (
        <ul className="sharedlg-links">
          {links.map((link) => {
            const shows = sharedText(link.options);
            const until = formatInIST(link.expiresAt, 'D MMM, h:mm a');
            const facts = `${until ? `Works until ${until}` : 'Active'}${
              link.sharedBy ? ` · by ${link.sharedBy}` : ''
            }`;
            return (
              <li key={link.token}>
                <div className="sharedlg-linktext">
                  <div title={shows}>{shows}</div>
                  <div title={facts}>{facts}</div>
                </div>
                <button type="button" className="sharedlg-textbtn" onClick={() => copy(link.url)}>
                  Copy
                </button>
                <button
                  type="button"
                  className="sharedlg-textbtn is-danger"
                  disabled={turningOff === link.token}
                  onClick={() => turnOff(link.token)}
                >
                  {turningOff === link.token ? 'Turning off…' : 'Turn off'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

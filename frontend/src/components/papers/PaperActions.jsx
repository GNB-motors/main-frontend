import { useState } from 'react';
import { Download, Loader2, Share2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { downloadPaper, sharePaper } from '../../utils/paperFile';

/** Download and Share for one file. `getLink` asks the server for a fresh link every time. */
export default function PaperActions({ getLink, buttonClass = 'pshell-btn' }) {
  const [busy, setBusy] = useState(null);

  const run = (name, action, failed) => async () => {
    setBusy(name);
    try {
      await action(await getLink());
    } catch {
      toast.error(failed);
    } finally {
      setBusy(null);
    }
  };

  const download = run('download', downloadPaper, 'The file could not be downloaded. Try again.');
  const share = run(
    'share',
    async (link) => {
      if ((await sharePaper(link)) !== 'copied') return;
      const hours = Math.round((link.expiresInSeconds || 3600) / 3600);
      toast.info(`Link copied. It works for ${hours} hour${hours === 1 ? '' : 's'}.`);
    },
    'The file could not be shared. Download it and attach it yourself.',
  );

  const spinner = <Loader2 size={14} className="xbtn-spin" aria-hidden="true" />;

  return (
    <>
      <button type="button" className={buttonClass} disabled={Boolean(busy)} onClick={download}>
        {busy === 'download' ? spinner : <Download size={14} aria-hidden="true" />}
        <span>Download</span>
      </button>
      <button type="button" className={buttonClass} disabled={Boolean(busy)} onClick={share}>
        {busy === 'share' ? spinner : <Share2 size={14} aria-hidden="true" />}
        <span>Share</span>
      </button>
    </>
  );
}

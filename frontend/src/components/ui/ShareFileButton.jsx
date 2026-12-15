import { useState } from 'react';
import { Loader2, Share2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { buildTableFile } from '../../lib/exportTable';
import { triggerFileDownload } from '../../utils/reportCsvExport';

/**
 * ShareFileButton — send a table's file straight to WhatsApp, mail, or any app
 * on the device, through the browser's own share sheet.
 *
 * Browsers share only some file types, and some share none. Excel is tried
 * first, then CSV; where neither can be shared the Excel file is downloaded,
 * and the message says to attach it.
 *
 *   <ShareFileButton title="Trip report" columns={columns} rows={rows} filename="trip-report" />
 */
export default function ShareFileButton({
  title,
  rows = [],
  columns = [],
  filename = 'export',
  meta = {},
  disabled = false,
  buttonClass = '',
}) {
  const [pending, setPending] = useState(false);

  const fileOf = async (format) => {
    const { blob, filename: name } = await buildTableFile({
      rows,
      columns,
      filename,
      format,
      meta,
    });
    return new File([blob], name, { type: blob.type.split(';')[0] });
  };

  const share = async () => {
    if (pending) return;
    setPending(true);
    try {
      const excel = await fileOf('xlsx');
      const tries = [async () => excel, () => fileOf('csv')];
      for (const next of tries) {
        const file = await next();
        if (!navigator.share || !navigator.canShare?.({ files: [file] })) continue;
        try {
          await navigator.share({ files: [file], title });
          return;
        } catch (err) {
          // Closing the share sheet is an answer, not a failure.
          if (err?.name === 'AbortError') return;
        }
      }
      triggerFileDownload(excel, excel.name);
      toast.info('This browser cannot share files. The report is downloaded: attach it yourself.');
    } catch (err) {
      toast.error(`Share failed: ${err?.message || 'unknown error'}`);
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      className={buttonClass || 'pshell-btn'}
      disabled={disabled || pending}
      onClick={share}
    >
      {pending ? (
        <Loader2 size={15} className="xbtn-spin" aria-hidden="true" />
      ) : (
        <Share2 size={15} aria-hidden="true" />
      )}
      <span>{pending ? 'Preparing…' : 'Share'}</span>
    </button>
  );
}

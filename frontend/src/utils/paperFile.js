/**
 * Save or send one file of a paper. `link` is { url, fileName, mimeType } from PaperFilesService:
 * the address works for an hour and the server names the file.
 */

export const downloadPaper = ({ url }) => {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
};

/**
 * The file itself through the share sheet of the device. A computer without one, or a file the
 * browser may not read, gets the link copied instead.
 * @returns {Promise<'shared' | 'closed' | 'copied'>}
 */
export const sharePaper = async ({ url, fileName, mimeType }) => {
  if (navigator.share && navigator.canShare) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: mimeType || blob.type });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
        return 'shared';
      }
    } catch (error) {
      // Closing the share sheet is an answer, not a failure.
      if (error?.name === 'AbortError') return 'closed';
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
};

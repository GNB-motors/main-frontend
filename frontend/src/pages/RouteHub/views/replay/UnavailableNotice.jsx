import { useEffect } from 'react';
import { describeError } from '@/errors/errorMessages';
import logger from '@/utils/logger';

/**
 * A failed lookup the owner can act on: plain words, its own Retry, and no raw
 * server text. The technical detail goes to the logger, never to the screen.
 */
export default function UnavailableNotice({ title, message, error, onRetry }) {
  useEffect(() => {
    if (!error) return;
    const info = describeError(error);
    logger.warn('RouteHub/Replay', `${title} (${info.kind})`, {
      status: info.status,
      requestId: info.requestId,
      error: error?.message ?? String(error),
    });
  }, [error, title]);
  return (
    <div className="rtool-load-error" role="alert">
      <b>{title}</b>
      <span style={{ marginLeft: 6 }}>{message}</span>
      {onRetry ? (
        <button type="button" className="btn btn--sm" onClick={onRetry} style={{ marginLeft: 8 }}>
          Retry
        </button>
      ) : null}
    </div>
  );
}

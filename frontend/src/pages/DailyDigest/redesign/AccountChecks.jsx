import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { formatIst } from '../../../utils/redesign/format';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count } from './drFormat';

/**
 * The GPS accounts to check: which one, what is wrong with it, since when, and
 * the way to that very account.
 */
export default function AccountChecks({ feeds }) {
  const { t } = useCopy(DIGEST_COPY);
  const location = useLocation();
  const linkState = { backTo: location.pathname + location.search + location.hash };
  const named = feeds.filter((feed) => feed.accountName);
  if (!named.length) {
    // An older server knows only that some account failed, not which one.
    return (
      <>
        <p className="dr-small">{t('wAccountsL')}</p>
        <Link to="/settings/fleetedge-accounts" state={linkState} className="dr-work-action">
          {t('wOpenAccounts')}
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </>
    );
  }
  return (
    <ul className="dr-account-checks">
      {named.map((feed) => {
        const isLogin = feed.problem === 'LOGIN';
        const isSilent = feed.problem === 'SILENT' || feed.problem === 'NO_DATA';
        const at = isLogin ? feed.since : isSilent ? feed.lastDataAt : null;
        const when = at ? formatIst(at, { withDate: true }) : null;
        const messageKey = isLogin ? 'accLogin' : isSilent ? 'accSilent' : 'accCheck';
        const whenKey = isLogin ? 'accSince' : 'accLastData';
        return (
          <li key={feed.key}>
            <strong>{feed.accountName}</strong>
            <p className="dr-small">
              {t(messageKey)} {when ? t(whenKey, { when }) : null}
            </p>
            {feed.trucks != null ? (
              <p className="dr-small">{t('accTrucks', { n: count(feed.trucks) })}</p>
            ) : null}
            <Link to={feed.to} state={linkState} className="dr-work-action">
              {t('accOpen')}
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

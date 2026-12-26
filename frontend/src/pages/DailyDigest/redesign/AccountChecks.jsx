import { Link } from 'react-router-dom';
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
  const named = feeds.filter((feed) => feed.accountName);
  if (!named.length) {
    // An older server knows only that some account failed, not which one.
    return (
      <>
        <p className="dr-small">{t('wAccountsL')}</p>
        <Link to="/settings/fleetedge-accounts" className="dr-work-action">
          {t('wOpenAccounts')}
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </>
    );
  }
  return (
    <ul className="dr-account-checks">
      {named.map((feed) => {
        const at = feed.problem === 'LOGIN' ? feed.since : feed.lastDataAt;
        const when = at ? formatIst(at, { withDate: true }) : null;
        return (
          <li key={feed.key}>
            <strong>{feed.accountName}</strong>
            <p className="dr-small">
              {t(feed.problem === 'LOGIN' ? 'accLogin' : 'accSilent')}{' '}
              {when ? t(feed.problem === 'LOGIN' ? 'accSince' : 'accLastData', { when }) : null}
            </p>
            {feed.trucks != null ? (
              <p className="dr-small">{t('accTrucks', { n: count(feed.trucks) })}</p>
            ) : null}
            <Link to={feed.to} className="dr-work-action">
              {t('accOpen')}
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

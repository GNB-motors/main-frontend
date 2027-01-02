import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import { FleetSearch } from '@/components/ui/FleetWorkspace';
import useCopy from '@/i18n/useCopy';
import PAPERS_COPY from './copy';
import { KINDS, kindText } from './papersModel';

/** Search, paper type and location. The location picker shows only when there is a choice. */
export default function PapersFilters({
  query,
  onQuery,
  kind,
  onKind,
  branchId,
  onBranch,
  branches,
}) {
  const { t } = useCopy(PAPERS_COPY);
  return (
    <>
      <FleetSearch
        fieldLabel={t('search')}
        label={t('search')}
        placeholder={t('searchHint')}
        value={query}
        onChange={onQuery}
      />
      <div className="fleet-field papers-field">
        <label htmlFor="papers-kind">{t('kind')}</label>
        <SearchableSelect
          id="papers-kind"
          aria-label={t('kind')}
          value={kind}
          onChange={(event) => onKind(event.target.value)}
        >
          <option value="">{t('allKinds')}</option>
          {KINDS.map((value) => (
            <option key={value} value={value}>
              {kindText(value, t)}
            </option>
          ))}
        </SearchableSelect>
      </div>
      {branches.length > 1 || branchId ? (
        <div className="fleet-field papers-field">
          <label htmlFor="papers-branch">{t('location')}</label>
          <SearchableSelect
            id="papers-branch"
            aria-label={t('location')}
            value={branchId}
            onChange={(event) => onBranch(event.target.value)}
          >
            <option value="">{t('allLocations')}</option>
            {branches.map((branch) => (
              <option key={branch._id || branch.id} value={branch._id || branch.id}>
                {branch.name || branch.branchName || t('location')}
              </option>
            ))}
          </SearchableSelect>
        </div>
      ) : null}
    </>
  );
}

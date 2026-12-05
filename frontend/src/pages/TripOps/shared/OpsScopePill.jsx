import { useActiveBranch } from '../../../contexts/BranchContext.jsx';
import OpsPill from './OpsPill';

/**
 * Which location the page shows, from the header's location switcher: the
 * active branch's name in a branch view, "All locations" in the enterprise
 * view (no branch selected). The API scope comes from the same switcher
 * (X-Branch-Id), so this pill and the data always agree.
 */
export default function OpsScopePill() {
  const { activeBranch } = useActiveBranch();
  return (
    <OpsPill tone={activeBranch ? 'info' : 'neutral'}>
      {activeBranch ? activeBranch.name : 'All locations'}
    </OpsPill>
  );
}

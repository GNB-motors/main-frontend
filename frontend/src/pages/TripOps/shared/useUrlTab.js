import { useSearchParams } from 'react-router-dom';

/**
 * The selected tab lives in `?tab=` so a view can be shared and Back works
 * (skill §5). The first tab is the default and is kept out of the URL.
 */
export default function useUrlTab(tabIds, param = 'tab') {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(param);
  const active = tabIds.includes(requested) ? requested : tabIds[0];
  const setActive = (id) => {
    const next = new URLSearchParams(searchParams);
    if (id === tabIds[0]) next.delete(param);
    else next.set(param, id);
    setSearchParams(next, { replace: true });
  };
  return [active, setActive];
}

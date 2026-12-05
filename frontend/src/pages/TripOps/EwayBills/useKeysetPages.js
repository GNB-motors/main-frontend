import { useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import { mergeItems } from './ewbModel';

/**
 * A keyset list (`{ items, nextCursor }`): the first page through useApi,
 * "Load more" pages through useMutation, and local patches so an action on
 * one row (attach, ignore, link) updates it without reloading every page.
 * Extra pages and patches belong to `scopeKey`: change a filter and they go.
 *
 * `fetchPage(params, signal)` gets `{ cursor }` for a later page.
 */
export default function useKeysetPages(fetchPage, deps, scopeKey) {
  const first = useApi((signal) => fetchPage({}, signal), deps, { scopeKey });
  const [extra, setExtra] = useState({ scope: scopeKey, pages: [], patches: {} });
  const more = useMutation((cursor, { signal }) => fetchPage({ cursor }, signal));

  const own = extra.scope === scopeKey ? extra : { scope: scopeKey, pages: [], patches: {} };
  const lastCursor = own.pages.length
    ? own.pages[own.pages.length - 1]?.nextCursor
    : first.data?.nextCursor;
  const items = mergeItems(
    first.data?.items,
    own.pages.map((p) => p?.items || []),
    own.patches,
  );

  const loadMore = async () => {
    const page = await more.mutate(lastCursor);
    if (!page) return;
    setExtra((prev) => {
      const base = prev.scope === scopeKey ? prev : { scope: scopeKey, pages: [], patches: {} };
      return { ...base, pages: [...base.pages, page] };
    });
  };

  /** Merge fields into one row; `null` removes it from the list. */
  const patch = (id, fields) =>
    setExtra((prev) => {
      const base = prev.scope === scopeKey ? prev : { scope: scopeKey, pages: [], patches: {} };
      return { ...base, patches: { ...base.patches, [id]: fields } };
    });

  const refetch = () => {
    setExtra({ scope: scopeKey, pages: [], patches: {} });
    first.refetch();
  };

  return {
    items,
    loaded: Boolean(first.data),
    loading: first.loading,
    error: first.error,
    refetch,
    loadMore,
    loadingMore: more.loading,
    moreError: more.error,
    hasMore: Boolean(lastCursor),
    patch,
  };
}

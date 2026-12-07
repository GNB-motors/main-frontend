import { useCallback, useEffect, useRef, useState } from 'react';
import placeListsApi from './placeListsApi.js';

/**
 * usePlaceLists — the org's saved place lists, for the Track page.
 *
 * The lists are fetched once, when the Places view is first opened, and every
 * change the server makes comes back as the changed list, so the state here is
 * replaced rather than merged: what the server says is what is shown.
 */
export default function usePlaceLists({ enabled = false } = {}) {
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const loaded = useRef(false);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await placeListsApi.list();
      setLists(Array.isArray(rows) ? rows : []);
      setError(null);
      return rows;
    } catch (err) {
      setError(err);
      return [];
    } finally {
      loaded.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled && !loaded.current) refetch();
  }, [enabled, refetch]);

  /** Put the list the server answered with back into the state. */
  const replace = useCallback((list) => {
    if (!list) return null;
    setLists((current) => current.map((row) => (row.id === list.id ? list : row)));
    return list;
  }, []);

  const createList = useCallback(async ({ name, color } = {}) => {
    const list = await placeListsApi.create({ name, color });
    if (list) setLists((current) => [...current, list]);
    return list;
  }, []);

  const renameList = useCallback(
    async (id, patch) => replace(await placeListsApi.update(id, patch)),
    [replace],
  );

  const deleteList = useCallback(async (id) => {
    await placeListsApi.remove(id);
    setLists((current) => current.filter((row) => row.id !== id));
  }, []);

  const addItem = useCallback(
    async (id, item) => replace(await placeListsApi.addItem(id, item)),
    [replace],
  );

  const removeItem = useCallback(
    async (id, itemId) => replace(await placeListsApi.removeItem(id, itemId)),
    [replace],
  );

  return {
    lists,
    loading,
    error,
    createList,
    renameList,
    deleteList,
    addItem,
    removeItem,
    refetch,
  };
}

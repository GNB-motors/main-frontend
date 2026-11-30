import { useCallback, useRef } from 'react';
import { useMutation } from '../../../hooks/useMutation';
import { newIdempotencyKey } from '../../../utils/idempotencyKey';

/**
 * useMutation for an /api/ops/v1 write: one Idempotency-Key per form, reused by
 * every retry until a save succeeds. A save that timed out may still have been
 * applied, so pressing Save again must send the same key, or the cost or load is
 * written twice. Only a success starts a new key.
 *
 * A component that writes to several records (a list's Attach or Verify
 * buttons) passes `scopeOf(payload)`, so each record keeps its own key.
 */
export function useOpsMutation(mutationFn, { scopeOf } = {}) {
  const keys = useRef(new Map());
  const scopeRef = useRef(scopeOf);
  scopeRef.current = scopeOf;
  const mutation = useMutation(mutationFn);
  const { mutate: run } = mutation;

  const mutate = useCallback(
    async (payload, options = {}) => {
      const scope = scopeRef.current ? String(scopeRef.current(payload)) : '';
      let key = keys.current.get(scope);
      if (!key) {
        key = newIdempotencyKey();
        keys.current.set(scope, key);
      }
      const result = await run(payload, { ...options, idempotencyKey: key });
      // useMutation answers a cancelled call with undefined: its outcome is
      // unknown, so the key stays for the retry.
      if (result !== undefined) keys.current.delete(scope);
      return result;
    },
    [run],
  );

  return { ...mutation, mutate };
}

export default useOpsMutation;

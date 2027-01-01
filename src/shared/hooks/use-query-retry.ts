import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useCallback } from "react";

/**
 * Returns a function that retries failed suspense queries from an error component. Pass the error
 * component's `reset`. Without also resetting the queries, they would throw the same error again.
 */
export function useQueryRetry(reset: () => void) {
  const queryReset = useQueryErrorResetBoundary();
  return useCallback(() => {
    queryReset.reset();
    reset();
  }, [queryReset, reset]);
}

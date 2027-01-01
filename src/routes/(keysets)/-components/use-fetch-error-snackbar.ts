import { useEffect, useEffectEvent } from "react";

import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

interface FetchErrorSnackbarOptions {
  failed: boolean;
  errorUpdatedAt: number;
  message: string;
  retryLabel: string;
  retry: () => Promise<unknown>;
}

export function useFetchErrorSnackbar({
  failed,
  errorUpdatedAt,
  message,
  retryLabel,
  retry,
}: FetchErrorSnackbarOptions) {
  const dispatch = useAppDispatch();
  // Callers pass a new function each render, which mustn't dismiss and report the same failure again.
  const retryLatest = useEffectEvent(() => void retry());
  useEffect(() => {
    if (!failed) return undefined;
    const id = dispatch(
      showSnackbar({
        message,
        sound: "error",
        action: { label: retryLabel, onClick: () => retryLatest() },
      }),
    );
    return () => {
      dispatch(snackbarDismissed(id));
    };
    // A failed retry needs another notification even while the query remains in error.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [dispatch, failed, errorUpdatedAt, message, retryLabel]);
}

interface RefetchErrorSnackbarOptions {
  query: {
    isRefetchError: boolean;
    errorUpdatedAt: number;
    refetch: () => Promise<unknown>;
  };
  message: string;
  retryLabel: string;
}

/** Reports a query's failed background refetches, with a retry that refetches it. */
export function useRefetchErrorSnackbar({
  query,
  message,
  retryLabel,
}: RefetchErrorSnackbarOptions) {
  useFetchErrorSnackbar({
    failed: query.isRefetchError,
    errorUpdatedAt: query.errorUpdatedAt,
    message,
    retryLabel,
    retry: query.refetch,
  });
}

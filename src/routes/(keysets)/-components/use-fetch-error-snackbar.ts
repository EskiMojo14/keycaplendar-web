import { useEffect } from "react";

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
  useEffect(() => {
    if (!failed) return undefined;
    const id = dispatch(
      showSnackbar({
        message,
        sound: "error",
        action: { label: retryLabel, onClick: () => void retry() },
      }),
    );
    return () => {
      dispatch(snackbarDismissed(id));
    };
    // A failed retry needs another notification even while the query remains in error.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [dispatch, failed, errorUpdatedAt, message, retryLabel, retry]);
}

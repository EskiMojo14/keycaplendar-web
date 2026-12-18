import { useRouter } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef } from "react";

import { getCurrentAccount } from "#/shared/lib/auth";
import type { Account } from "#/shared/lib/auth/account";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

interface ProfileResetNoticeOptions {
  account: Account | null;
  /** Opens the profile dialog from the notice's action. */
  onEdit: () => void;
}

/**
 * Tells the user once that an admin reset their profile, then clears the reset so the notice is
 * not shown again. The notice stays until dismissed, and is removed if the account changes.
 */
export function useProfileResetNotice({ account, onEdit }: ProfileResetNoticeOptions) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const dispatch = useAppDispatch();
  const accountId = account?.id;
  const resetAt = account?.metadata.profile_reset_at;
  const shown = useRef<{ resetAt: string; snackbarId: string } | null>(null);
  const edit = useEffectEvent(onEdit);

  useEffect(() => {
    if (!accountId || !resetAt || shown.current?.resetAt === resetAt) return;
    const snackbarId = dispatch(
      showSnackbar({
        message: copy.resetNotice.message,
        action: { label: copy.resetNotice.action, onClick: () => edit() },
      }),
    );
    shown.current = { resetAt, snackbarId };

    async function acknowledge(id: string, at: string) {
      const { error } = await supabase
        .from("user_metadata")
        .update({ profile_reset_at: null })
        .eq("user_id", id)
        .eq("profile_reset_at", at);
      if (error) throw error;
      // The next navigation reads the acknowledged account instead of a stale copy.
      await queryClient.invalidateQueries({
        queryKey: getCurrentAccount().queryKey,
        refetchType: "none",
      });
    }
    acknowledge(accountId, resetAt).catch((error: unknown) => {
      console.error("Could not acknowledge the profile reset.", error);
    });
  }, [dispatch, supabase, queryClient, accountId, resetAt]);

  useEffect(
    () => () => {
      if (!shown.current) return;
      dispatch(snackbarDismissed(shown.current.snackbarId));
      shown.current = null;
    },
    // Dismiss the notice when a different account signs in, not only on unmount.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
    [dispatch, accountId],
  );
}

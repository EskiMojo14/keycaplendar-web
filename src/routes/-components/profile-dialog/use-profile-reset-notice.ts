import { useRouter } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";

import { getCurrentAccount } from "#/shared/lib/auth";
import type { Account } from "#/shared/lib/auth/account";
import { bannerRemoved, showBanner } from "#/shared/lib/banner";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

interface ProfileResetNoticeOptions {
  account: Account | null;
  /** Opens the profile dialog from the notice's action. */
  onEdit: () => void;
}

/**
 * Tells the user that an admin reset their profile until they dismiss the notice or choose to edit
 * their profile, which clears the reset so the notice is not shown again. The notice is removed
 * when the reset clears another way, such as by saving the profile, or the account changes.
 */
export function useProfileResetNotice({ account, onEdit }: ProfileResetNoticeOptions) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const dispatch = useAppDispatch();
  const accountId = account?.id;
  const resetAt = account?.metadata.profile_reset_at;
  const edit = useEffectEvent(onEdit);

  useEffect(() => {
    if (!accountId || !resetAt) return undefined;

    const acknowledge = async () => {
      const { error } = await supabase
        .from("user_metadata")
        .update({ profile_reset_at: null })
        .eq("user_id", accountId)
        .eq("profile_reset_at", resetAt);
      if (error) throw error;
      // The next navigation reads the acknowledged account instead of a stale copy.
      await queryClient.invalidateQueries({
        queryKey: getCurrentAccount().queryKey,
        refetchType: "none",
      });
    };
    const acknowledgeReset = () => {
      acknowledge().catch((error: unknown) => {
        console.error("Could not acknowledge the profile reset.", error);
        dispatch(
          showSnackbar({
            message: copy.resetNotice.acknowledgeError,
            showCloseButton: true,
            sound: "error",
          }),
        );
      });
    };

    const bannerId = dispatch(
      showBanner({
        message: copy.resetNotice.message,
        icon: "account_circle",
        actions: [
          { label: copy.resetNotice.dismiss, onClick: acknowledgeReset },
          {
            label: copy.resetNotice.action,
            onClick: () => {
              acknowledgeReset();
              edit();
            },
          },
        ],
      }),
    );
    // Remove the notice once the reset clears another way, or the account changes.
    return () => {
      dispatch(bannerRemoved(bannerId));
    };
  }, [dispatch, supabase, queryClient, accountId, resetAt]);
}

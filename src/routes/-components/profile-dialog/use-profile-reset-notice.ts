import { useRouter } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";

import { getCurrentAccount } from "#/shared/lib/auth";
import type { Account } from "#/shared/lib/auth/account";
import { bannerRemoved, showBanner } from "#/shared/lib/banner";
import type { BannerSound } from "#/shared/lib/banner";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

/** The notice becomes obsolete once its reset clears or the account changes. */
type NoticeState =
  | { status: "hidden" }
  | { status: "shown"; bannerId: string }
  | { status: "obsolete" };

interface ProfileResetNoticeOptions {
  account: Account | null;
  /** Called when the notice is shown, to prepare the profile dialog. */
  onShow?: () => void;
  /**
   * Opens the profile dialog from the notice's action. Rejects if the dialog could not load, after
   * reporting it, so the notice stays.
   */
  onEdit: () => Promise<void>;
}

/**
 * Tells the user that an admin reset their profile until they dismiss the notice or choose to edit
 * their profile, which clears the reset so the notice is not shown again. The notice is removed
 * when the reset clears another way, such as by saving the profile, or the account changes.
 */
export function useProfileResetNotice({ account, onShow, onEdit }: ProfileResetNoticeOptions) {
  const router = useRouter();
  const { supabase, queryClient } = router.options.context;
  const dispatch = useAppDispatch();
  const accountId = account?.id;
  const resetAt = account?.metadata.profile_reset_at;
  const edit = useEffectEvent(onEdit);
  const prepare = useEffectEvent(() => onShow?.());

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

    let notice: NoticeState = { status: "hidden" };
    const isObsolete = () => notice.status === "obsolete";
    const showNotice = (sound?: BannerSound) => {
      const bannerId = dispatch(
        showBanner({
          message: copy.resetNotice.message,
          icon: "account_circle",
          sound,
          actions: [
            { label: copy.resetNotice.dismiss, onClick: acknowledgeReset },
            { label: copy.resetNotice.action, onClick: () => void editProfile() },
          ],
        }),
      );
      notice = { status: "shown", bannerId };
    };
    const editProfile = async () => {
      // Choosing the action removed the banner.
      notice = { status: "hidden" };
      try {
        await edit();
      } catch {
        // The failure's snackbar already plays a sound.
        if (!isObsolete()) showNotice("none");
        return;
      }
      acknowledgeReset();
    };

    showNotice();
    prepare();
    // Remove the notice once the reset clears another way, or the account changes.
    return () => {
      if (notice.status === "shown") dispatch(bannerRemoved(notice.bannerId));
      notice = { status: "obsolete" };
    };
  }, [dispatch, supabase, queryClient, accountId, resetAt]);
}

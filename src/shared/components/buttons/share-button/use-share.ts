import { useState, useSyncExternalStore } from "react";

import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

// Capability is fixed for this document; the server snapshot avoids hydration mismatches.
function subscribeToShareSupport() {
  return () => {};
}

/**
 * Shares a link with the native share sheet where the browser supports it, or copies it to the
 * clipboard otherwise, reporting the outcome in a snackbar.
 */
export function useShare(url: string) {
  const dispatch = useAppDispatch();
  const [sharing, setSharing] = useState(false);
  const nativeShare = useSyncExternalStore(
    subscribeToShareSupport,
    () =>
      typeof navigator.share === "function" &&
      (typeof navigator.canShare !== "function" || navigator.canShare({ url })),
    () => false,
  );

  async function share() {
    setSharing(nativeShare);
    try {
      if (nativeShare) {
        await navigator.share({ url });
      } else {
        await navigator.clipboard.writeText(url);
        dispatch(showSnackbar(copy.linkCopied));
      }
    } catch (error) {
      if (nativeShare && error instanceof DOMException && error.name === "AbortError") return;
      console.error(nativeShare ? "Could not share link." : "Could not copy link.", error);
      dispatch(
        showSnackbar({
          message: nativeShare ? copy.shareError : copy.copyError,
          sound: "error",
        }),
      );
    } finally {
      setSharing(false);
    }
  }

  return { nativeShare, sharing, share };
}

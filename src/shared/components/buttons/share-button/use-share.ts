import { useState, useSyncExternalStore } from "react";

import { useCopyText } from "#/shared/hooks/use-copy-text";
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
  const copyText = useCopyText();
  const [sharing, setSharing] = useState(false);
  const nativeShare = useSyncExternalStore(
    subscribeToShareSupport,
    () =>
      typeof navigator.share === "function" &&
      (typeof navigator.canShare !== "function" || navigator.canShare({ url })),
    () => false,
  );

  async function share() {
    if (!nativeShare) {
      await copyText(url, { copied: copy.linkCopied, error: copy.copyError });
      return;
    }
    setSharing(true);
    try {
      await navigator.share({ url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Could not share link.", error);
      dispatch(showSnackbar({ message: copy.shareError, sound: "error" }));
    } finally {
      setSharing(false);
    }
  }

  return { nativeShare, sharing, share };
}

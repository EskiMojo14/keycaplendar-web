import { useState, useSyncExternalStore } from "react";

import { IconButton, type IconButtonProps } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

export interface ShareButtonProps extends Omit<
  IconButtonProps,
  | "icon"
  | "loading"
  | "onClick"
  | "selected"
  | "selectionSound"
  | "aria-label"
  | "aria-labelledby"
  | "tooltip"
> {
  url: string;
}

// Capability is fixed for this document; the server snapshot avoids hydration mismatches.
function subscribeToShareSupport() {
  return () => {};
}

export function ShareButton({ url, tooltipAsLabel = false, ...props }: ShareButtonProps) {
  const dispatch = useAppDispatch();
  const [sharing, setSharing] = useState(false);
  const nativeShare = useSyncExternalStore(
    subscribeToShareSupport,
    () =>
      typeof navigator.share === "function" &&
      (typeof navigator.canShare !== "function" || navigator.canShare({ url })),
    () => false,
  );
  const label = nativeShare ? copy.share : copy.copyLink;

  async function handleClick() {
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

  return (
    <IconButton
      {...props}
      tooltip={label}
      tooltipAsLabel={tooltipAsLabel}
      aria-label={nativeShare ? copy.shareLabel : copy.copyLinkLabel}
      loading={sharing}
      icon={nativeShare ? <MdSymbol>share</MdSymbol> : <MdSymbol>content_copy</MdSymbol>}
      onClick={() => void handleClick()}
    />
  );
}

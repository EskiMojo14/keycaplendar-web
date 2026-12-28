import * as shareCopy from "#/shared/components/buttons/share-button/copy";
import { useCopyText } from "#/shared/hooks/use-copy-text";
import { collectionShareUrl } from "#/shared/lib/keysets/collections";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

interface SharedCollection {
  id: string;
  name: string;
  shareToken: string;
}

/** By collection ID. Shared by every page, as a message stays open when its owner navigates. */
const snackbarIds = new Map<string, string>();

/**
 * Announces that a collection is now shared, with an action that copies its link. Dismiss the
 * message once the link stops working.
 */
export function useCollectionSharedSnackbar() {
  const dispatch = useAppDispatch();
  const copyText = useCopyText();

  function dismissShared(id: string) {
    const snackbarId = snackbarIds.get(id);
    if (snackbarId === undefined) return;
    dispatch(snackbarDismissed(snackbarId));
    snackbarIds.delete(id);
  }

  function showShared({ id, name, shareToken }: SharedCollection) {
    dismissShared(id);
    const snackbarId = dispatch(
      showSnackbar({
        message: copy.sharingStarted(name),
        action: {
          label: shareCopy.copyLink,
          onClick: () =>
            void copyText(collectionShareUrl(shareToken), {
              copied: shareCopy.linkCopied,
              error: shareCopy.copyError,
            }),
        },
      }),
    );
    snackbarIds.set(id, snackbarId);
  }

  return { showShared, dismissShared };
}

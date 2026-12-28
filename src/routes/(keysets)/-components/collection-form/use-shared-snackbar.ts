import * as shareCopy from "#/shared/components/buttons/share-button/copy";
import { useCopyText } from "#/shared/hooks/use-copy-text";
import { collectionShareUrl } from "#/shared/lib/keysets/collections";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

/** Announces that a collection is now shared, with an action that copies its link. */
export function useCollectionSharedSnackbar() {
  const dispatch = useAppDispatch();
  const copyText = useCopyText();
  return function showShared(name: string, shareToken: string) {
    dispatch(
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
  };
}

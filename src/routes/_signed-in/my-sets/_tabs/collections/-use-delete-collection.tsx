import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import {
  deleteCollection,
  restoreCollection,
  type Collection,
} from "#/shared/lib/keysets/collections";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";

interface DeleteCollectionOptions {
  onDeleted: (id: string) => void;
}

/** Shared by every visit to the page, as messages stay open when people navigate. */
const outcomeIds = new Set<string>();

/** Deletes a collection once confirmed, and offers Undo in a snackbar. */
export function useDeleteCollection(
  owner: Parameters<typeof deleteCollection>[0],
  { onDeleted }: DeleteCollectionOptions,
) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const router = useRouter();

  function showOutcome(options: Parameters<typeof showSnackbar>[0]) {
    outcomeIds.add(dispatch(showSnackbar(options)));
  }

  /** Replaces earlier messages, so that Undo always applies to the latest deletion. */
  function showDeletionOutcome(options: Parameters<typeof showSnackbar>[0]) {
    for (const id of outcomeIds) dispatch(snackbarDismissed(id));
    outcomeIds.clear();
    showOutcome(options);
  }

  const restoreOptions = restoreCollection(owner);
  const restore = useMutation({
    ...restoreOptions,
    onSuccess: async (...args) => {
      const [restored, { name }] = args;
      showOutcome(
        restored
          ? copy.deletion.restored(name)
          : {
              message: copy.deletion.restoreExpired(name),
              showCloseButton: true,
              sound: "error",
            },
      );
      await restoreOptions.onSuccess?.(...args);
      // The collection's own page decides whether it's found in its loader.
      if (restored) void router.invalidate();
    },
    onError: (error, collection) => {
      console.error("Could not restore collection", error);
      showOutcome({
        message: copy.deletion.restoreError(collection.name),
        sound: "error",
        action: { label: copy.deletion.retry, onClick: () => restore.mutate(collection) },
      });
    },
  });

  const deletionOptions = deleteCollection(owner);
  const deletion = useMutation({
    ...deletionOptions,
    onSuccess: (...args) => {
      const [deleted, collection] = args;
      onDeleted(collection.id);
      showDeletionOutcome({
        message: deleted
          ? copy.deletion.deleted(collection.name)
          : copy.deletion.alreadyDeleted(collection.name),
        action: { label: copy.deletion.undo, onClick: () => restore.mutate(collection) },
      });
      return deletionOptions.onSuccess?.(...args);
    },
    onError: (error, { name }) => {
      console.error("Could not delete collection", error);
      showDeletionOutcome({
        message: copy.deletion.error(name),
        showCloseButton: true,
        sound: "error",
      });
    },
  });

  return async function requestDeletion({ id, name, shareToken }: Collection) {
    const confirmed = await confirm({
      heroIcon: <MdSymbol>delete</MdSymbol>,
      title: copy.deletion.title(name),
      description:
        shareToken === null ? copy.deletion.description : copy.deletion.sharedDescription,
      confirmLabel: copy.actions.delete,
      destructive: true,
    });
    if (confirmed) deletion.mutate({ id, name });
  };
}

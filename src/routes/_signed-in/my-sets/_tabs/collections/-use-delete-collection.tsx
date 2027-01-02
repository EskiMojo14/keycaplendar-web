import { useMutation } from "@tanstack/react-query";

import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import {
  deleteCollection,
  restoreCollection,
  type Collection,
} from "#/shared/lib/keysets/collections";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-copy";

interface DeleteCollectionOptions {
  onDeleted: (id: string) => void;
}

/** Deletes a collection once confirmed, and offers Undo in a snackbar. */
export function useDeleteCollection(
  owner: Parameters<typeof deleteCollection>[0],
  { onDeleted }: DeleteCollectionOptions,
) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();

  const restoreOptions = restoreCollection(owner);
  const restore = useMutation({
    ...restoreOptions,
    onSuccess: (...args) => {
      const [restored, { name }] = args;
      dispatch(
        showSnackbar(
          restored
            ? copy.deletion.restored(name)
            : {
                message: copy.deletion.restoreExpired(name),
                showCloseButton: true,
                sound: "error",
              },
        ),
      );
      return restoreOptions.onSuccess?.(...args);
    },
    onError: (error, collection) => {
      console.error("Could not restore collection", error);
      dispatch(
        showSnackbar({
          message: copy.deletion.restoreError(collection.name),
          sound: "error",
          action: { label: copy.deletion.retry, onClick: () => restore.mutate(collection) },
        }),
      );
    },
  });

  const deletionOptions = deleteCollection(owner);
  const deletion = useMutation({
    ...deletionOptions,
    onSuccess: (...args) => {
      const [deleted, collection] = args;
      onDeleted(collection.id);
      dispatch(
        showSnackbar({
          message: deleted
            ? copy.deletion.deleted(collection.name)
            : copy.deletion.alreadyDeleted(collection.name),
          action: { label: copy.deletion.undo, onClick: () => restore.mutate(collection) },
        }),
      );
      return deletionOptions.onSuccess?.(...args);
    },
    onError: (error, { name }) => {
      console.error("Could not delete collection", error);
      dispatch(
        showSnackbar({
          message: copy.deletion.error(name),
          showCloseButton: true,
          sound: "error",
        }),
      );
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

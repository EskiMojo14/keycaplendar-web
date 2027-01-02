import { useMutation, type QueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { isKeysetDependentQuery } from "#/routes/(keysets)/-dependent-queries";
import { removeFromResults } from "#/routes/(keysets)/-remove-from-results";
import { useGoBack } from "#/routes/(keysets)/keysets/-components/detail-back/use-go-back";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import { showSnackbar } from "#/shared/lib/snackbar";
import { retryTransactionRollback } from "#/shared/lib/supabase";
import { useAppDispatch } from "#/shared/store/hooks";
import type { AppSupabaseClient } from "#types/supabase";

import { deletion as copy } from "./copy";

interface DeletedKeyset {
  id: string;
  name: string;
}

interface DeletionRequest extends DeletedKeyset {
  /** The page the keyset was deleted from, which is left only if it's still open. */
  pathname: string;
}

interface RestoreRequest extends DeletedKeyset {
  deletionId: string;
}

const resultRoots = [
  keysetQueryRoots.explore,
  keysetQueryRoots.search,
  keysetQueryRoots.savedSets,
  keysetQueryRoots.collections,
];

/** Other queries whose rows are deleted and restored with a keyset. */
const attachedRoots = new Set<unknown>([
  "colours",
  "colour-systems",
  "collections",
  "keyset-memberships",
  "catalog-review-issues",
]);

function invalidateKeyset(client: QueryClient, refetchType?: "none") {
  return client.invalidateQueries({
    predicate: (query) => isKeysetDependentQuery(query) || attachedRoots.has(query.queryKey[0]),
    refetchType,
  });
}

/** Deletes a keyset once confirmed, returns to the previous page, and offers Undo in a snackbar. */
export function useDeleteKeyset(supabase: AppSupabaseClient, { id, name }: DeletedKeyset) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const router = useRouter();
  const goBack = useGoBack();

  const restore = useMutation({
    retry: retryTransactionRollback,
    mutationFn: async ({ deletionId }: RestoreRequest) => {
      await supabase.rpc("restore_keyset", { p_deletion_id: deletionId }).throwOnError();
    },
    onSuccess: (_data, request, _result, { client }) => {
      dispatch(showSnackbar(copy.restored(request.name)));
      return invalidateKeyset(client);
    },
    onError: (error, request) => {
      console.error("Could not restore keyset", error);
      dispatch(
        showSnackbar({
          message: copy.restoreError(request.name),
          sound: "error",
          action: { label: copy.retry, onClick: () => restore.mutate(request) },
        }),
      );
    },
  });

  // The function is stable, unlike the mutation, so `onDelete` doesn't change while deleting.
  const {
    mutate: remove,
    isPending,
    variables,
  } = useMutation({
    retry: retryTransactionRollback,
    mutationFn: async (request: DeletionRequest) => {
      const { data } = await supabase.rpc("delete_keyset", { p_id: request.id }).throwOnError();
      return data;
    },
    onSuccess: async (deletionId, request, _result, { client }) => {
      for (const root of resultRoots) removeFromResults(client, [root], request.id);
      // Refetching now would replace the open details with a not-found page before leaving them.
      await invalidateKeyset(client, "none");
      if (router.latestLocation.pathname === request.pathname) goBack();
      dispatch(
        showSnackbar({
          message: copy.deleted(request.name),
          action: {
            label: copy.undo,
            onClick: () => restore.mutate({ id: request.id, name: request.name, deletionId }),
          },
        }),
      );
    },
    onError: (error, request) => {
      console.error("Could not delete keyset", error);
      dispatch(
        showSnackbar({ message: copy.error(request.name), showCloseButton: true, sound: "error" }),
      );
    },
  });

  async function requestDeletion() {
    const { pathname } = router.latestLocation;
    const confirmed = await confirm({
      heroIcon: <MdSymbol>delete</MdSymbol>,
      title: copy.title(name),
      description: copy.description,
      confirmLabel: copy.confirm,
      destructive: true,
    });
    if (confirmed) remove({ id, name, pathname });
  }

  return {
    onDelete: () => void requestDeletion(),
    // Moving to another keyset keeps this mounted.
    deleting: isPending && variables.id === id,
  };
}

import { PostgrestError } from "@supabase/supabase-js";
import { useMutation, type Query, type QueryClient } from "@tanstack/react-query";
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

const resultRoots = [
  keysetQueryRoots.explore,
  keysetQueryRoots.search,
  keysetQueryRoots.savedSets,
  keysetQueryRoots.collections,
];

/** Other queries whose rows are hidden and restored with a keyset. */
const attachedRoots = new Set<unknown>([
  "colours",
  "colour-systems",
  "collections",
  "keyset-memberships",
  "catalog-review-issues",
]);

function isAffectedQuery(query: Query) {
  return isKeysetDependentQuery(query) || attachedRoots.has(query.queryKey[0]);
}

/** Takes a deleted keyset out of the cache, leaving affected queries stale but not refetching. */
async function removeKeyset(client: QueryClient, id: string) {
  // A response read before the deletion would bring the keyset back and mark its query fresh.
  await client.cancelQueries({
    // Cancelling a first load would fail the page waiting for it.
    predicate: (query) => query.state.data !== undefined && isAffectedQuery(query),
  });
  for (const root of resultRoots) removeFromResults(client, [root], id);
  await client.invalidateQueries({ predicate: isAffectedQuery, refetchType: "none" });
}

/** Whether a function found no keyset to change, which trying again can't fix. */
function isMissingKeyset(error: unknown) {
  return error instanceof PostgrestError && error.code === "P0002";
}

/** Deletes a keyset once confirmed, returns to the previous page, and offers Undo in a snackbar. */
export function useDeleteKeyset(supabase: AppSupabaseClient, { id, name }: DeletedKeyset) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const router = useRouter();
  const goBack = useGoBack();

  const restore = useMutation({
    retry: retryTransactionRollback,
    mutationFn: async (request: DeletedKeyset) => {
      try {
        await supabase.rpc("restore_keyset", { p_id: request.id }).throwOnError();
        return true;
      } catch (error) {
        if (!isMissingKeyset(error)) throw error;
        // It's visible if someone else, or an attempt whose response was lost, restored it.
        const { data } = await supabase
          .from("keysets")
          .select("id")
          .eq("id", request.id)
          .maybeSingle()
          .throwOnError();
        return data !== null;
      }
    },
    onSuccess: (restored, request, _result, { client }) => {
      dispatch(
        showSnackbar(
          restored
            ? copy.restored(request.name)
            : {
                message: copy.restoreExpired(request.name),
                showCloseButton: true,
                sound: "error",
              },
        ),
      );
      return client.invalidateQueries({ predicate: isAffectedQuery });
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

  const {
    mutate: remove,
    isPending,
    variables,
  } = useMutation({
    retry: retryTransactionRollback,
    mutationFn: async (request: DeletionRequest) => {
      try {
        await supabase.rpc("delete_keyset", { p_id: request.id }).throwOnError();
        return copy.deleted(request.name);
      } catch (error) {
        // Someone else, or an attempt whose response was lost, deleted it.
        if (isMissingKeyset(error)) return copy.alreadyDeleted(request.name);
        throw error;
      }
    },
    onSuccess: async (message, request, _result, { client }) => {
      await removeKeyset(client, request.id);
      if (router.latestLocation.pathname === request.pathname) {
        // The previous page refetches its stale queries when it mounts.
        goBack();
      } else {
        void client.refetchQueries({
          type: "active",
          // The details can still be open while the next page loads, and would become a not-found page.
          predicate: (query) =>
            isAffectedQuery(query) &&
            !(query.queryKey[0] === keysetQueryRoots.detail && query.queryKey[1] === request.id),
        });
      }
      dispatch(
        showSnackbar({
          message,
          action: {
            label: copy.undo,
            onClick: () => restore.mutate({ id: request.id, name: request.name }),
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

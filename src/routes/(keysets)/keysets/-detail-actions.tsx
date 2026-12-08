import {
  QueryErrorResetBoundary,
  useIsMutating,
  useMutation,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Suspense } from "react";

import { favouriteKeysetsAccountOptions } from "#/routes/(keysets)/search/-queries";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import type { createClient } from "#/shared/lib/supabase";
import {
  savedSetMembershipOptions,
  savedSetMutationKey,
  savedSetsAccountKey,
} from "#/shared/lib/user-keyset-queries";
import {
  addUserKeyset,
  removeUserKeyset,
  type UserKeysetCategory,
} from "#/shared/lib/user-keysets";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./-detail-copy";

interface DetailActionsProps {
  accountId: string;
  keysetId: string;
  supabase: ReturnType<typeof createClient>;
}

interface ToggleRequest {
  category: UserKeysetCategory;
  selected: boolean;
}

interface SavedSetButtonsProps {
  selected: Array<UserKeysetCategory>;
  pending?: ToggleRequest;
  disabled?: boolean;
  onToggle: (request: ToggleRequest) => void;
}

export function SavedSetButtons({ selected, pending, disabled, onToggle }: SavedSetButtonsProps) {
  const categories = [
    {
      category: "favorites",
      label: copy.savedSets.favourites,
      icon: <MdSymbol>favorite</MdSymbol>,
    },
    { category: "bought", label: copy.savedSets.bought, icon: <MdSymbol>shopping_cart</MdSymbol> },
    { category: "hidden", label: copy.savedSets.hidden, icon: <MdSymbol>visibility_off</MdSymbol> },
  ] as const;

  return (
    <ButtonGroup variant="connected" aria-label={copy.savedSets.label}>
      {categories.map(({ category, label, icon }) => {
        const isSelected =
          pending?.category === category ? !pending.selected : selected.includes(category);
        return (
          <Button
            key={category}
            color="tonal"
            selected={isSelected}
            aria-disabled={disabled || Boolean(pending)}
            icon={icon}
            onClick={() => onToggle({ category, selected: isSelected })}
          >
            {label}
          </Button>
        );
      })}
    </ButtonGroup>
  );
}

export function DetailActions(props: DetailActionsProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify([props.accountId, props.keysetId])}
          errorComponent={SavedSetsError}
          onCatch={(error) => console.error("Could not load saved-set status.", error)}
        >
          <Suspense fallback={<LoadingIndicator label={copy.savedSets.loading} />}>
            <SavedSetsData key={props.accountId} {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function SavedSetsError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <div role="alert">
      {copy.savedSets.loadError}{" "}
      <Button
        color="text"
        onClick={() => {
          queryReset.reset();
          reset();
        }}
      >
        {copy.savedSets.retry}
      </Button>
    </div>
  );
}

function SavedSetsData({ supabase, accountId, keysetId }: DetailActionsProps) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const add = useServerFn(addUserKeyset);
  const remove = useServerFn(removeUserKeyset);
  const options = savedSetMembershipOptions(supabase, accountId, keysetId);
  const memberships = useSuspenseQuery(options);
  const mutationKey = savedSetMutationKey(accountId, keysetId);
  const isMutating = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    mutationFn: async ({ category, selected }: ToggleRequest) => {
      const data = { keysetId, category };
      if (selected) await remove({ data });
      else await add({ data });
    },
    onMutate: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: options.queryKey }),
        queryClient.cancelQueries({ queryKey: favouriteKeysetsAccountOptions(accountId).queryKey }),
        queryClient.cancelQueries({ queryKey: savedSetsAccountKey(accountId) }),
      ]);
    },
    onSuccess: async (_result, { category, selected }) => {
      queryClient.setQueryData<Array<UserKeysetCategory>>(options.queryKey, (previous) => {
        if (!previous) return previous;
        return selected ? previous.filter((item) => item !== category) : [...previous, category];
      });
      const favourites = favouriteKeysetsAccountOptions(accountId);
      if (category === "favorites") {
        queryClient.setQueriesData<Array<string>>(
          {
            queryKey: favourites.queryKey,
            predicate: ({ queryKey }) =>
              Array.isArray(queryKey[2]) && queryKey[2].includes(keysetId),
          },
          (previous) => {
            if (!previous) return previous;
            if (selected) return previous.filter((id) => id !== keysetId);
            return previous.includes(keysetId) ? previous : [...previous, keysetId];
          },
        );
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: options.queryKey }),
        queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
        ...(category === "favorites"
          ? [queryClient.invalidateQueries({ queryKey: favourites.queryKey })]
          : []),
      ]);
    },
    onError: (error) => {
      console.error("Could not update saved-set status.", error);
      dispatch(showSnackbar({ message: copy.savedSets.saveError, sound: "error" }));
    },
  });

  return (
    <>
      <SavedSetButtons
        selected={memberships.data}
        pending={mutation.isPending ? mutation.variables : undefined}
        disabled={isMutating}
        onToggle={(request) => mutation.mutate(request)}
      />
      {memberships.isRefetchError && (
        <div role="alert">
          {copy.savedSets.loadError}{" "}
          <Button color="text" onClick={() => void memberships.refetch()}>
            {copy.savedSets.retry}
          </Button>
        </div>
      )}
    </>
  );
}

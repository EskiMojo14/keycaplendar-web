import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { exploreFavouriteResultsFilter } from "#/routes/(keysets)/(explore)/-queries";
import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import * as copy from "#/routes/(keysets)/search/-copy";
import {
  favouriteKeysetsAccountOptions,
  keysetSearchAccountKey,
} from "#/routes/(keysets)/search/-queries";
import {
  IconButton,
  type IconButtonColor,
  type IconButtonSize,
} from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";
import { showSnackbar } from "#/shared/lib/snackbar";
import {
  savedSetMembershipKey,
  savedSetMutationKey,
  savedSetMutationScope,
  savedSetsAccountKey,
  type SavedSetToggle,
} from "#/shared/lib/user-keyset-queries";
import {
  addUserKeyset,
  removeUserKeyset,
  type UserKeysetCategory,
} from "#/shared/lib/user-keysets";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";

interface UseFavouriteActionProps {
  keyset: Pick<Keyset, "id" | "profile" | "non_default_material" | "colorway" | "revision">;
  accountId: string;
  selected: boolean | undefined;
}

function useFavouriteAction({ keyset, accountId, selected }: UseFavouriteActionProps) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const add = useServerFn(addUserKeyset);
  const remove = useServerFn(removeUserKeyset);
  const mutationKey = savedSetMutationKey(accountId, keyset.id);
  const isMutating = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    scope: savedSetMutationScope(accountId, keyset.id),
    mutationFn: async ({ selected: wasSelected }: SavedSetToggle) => {
      const data = { keysetId: keyset.id, category: "favorites" as const };
      if (wasSelected) await remove({ data });
      else await add({ data });
    },
    onMutate: async () => {
      await promiseAllKeyed({
        memberships: queryClient.cancelQueries({
          queryKey: savedSetMembershipKey(accountId, keyset.id),
        }),
        savedSets: queryClient.cancelQueries({ queryKey: savedSetsAccountKey(accountId) }),
        favourites: queryClient.cancelQueries({
          queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        }),
        search: queryClient.cancelQueries({ queryKey: keysetSearchAccountKey(accountId) }),
        explore: queryClient.cancelQueries(exploreFavouriteResultsFilter(accountId)),
      });
    },
    onSuccess: (_result, { selected: wasSelected }) => {
      const accountOptions = favouriteKeysetsAccountOptions(accountId);
      const membershipKey = savedSetMembershipKey(accountId, keyset.id);
      queryClient.setQueryData<Array<UserKeysetCategory>>(membershipKey, (previous) => {
        if (!previous) return previous;
        if (wasSelected) return previous.filter((category) => category !== "favorites");
        return previous.includes("favorites") ? previous : [...previous, "favorites"];
      });
      queryClient.setQueriesData<Array<string>>(
        {
          queryKey: accountOptions.queryKey,
          predicate: ({ queryKey }) =>
            Array.isArray(queryKey[2]) && queryKey[2].includes(keyset.id),
        },
        (previous) => {
          if (!previous) return previous;
          if (wasSelected) return previous.filter((id) => id !== keyset.id);
          return previous.includes(keyset.id) ? previous : [...previous, keyset.id];
        },
      );
    },
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey, exact: true }) !== 1) return;
      await promiseAllKeyed({
        favourites: queryClient.invalidateQueries({
          queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        }),
        memberships: queryClient.invalidateQueries({
          queryKey: savedSetMembershipKey(accountId, keyset.id),
        }),
        savedSets: queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
        search: queryClient.invalidateQueries({ queryKey: keysetSearchAccountKey(accountId) }),
        explore: queryClient.invalidateQueries(exploreFavouriteResultsFilter(accountId)),
      });
    },
    onError: (error) => {
      console.error("Could not update favourite.", error);
      dispatch(showSnackbar({ message: copy.favourites.saveError, sound: "error" }));
    },
  });
  const name = keysetNameCopy.name(keyset);
  const displayedSelection = mutation.isPending ? !mutation.variables.selected : selected;
  return {
    name,
    displayedSelection,
    isMutating,
    mutation,
  };
}

interface FavouriteActionProps extends UseFavouriteActionProps {
  color?: IconButtonColor;
  size?: IconButtonSize;
}

export function FavouriteIconButton({
  keyset,
  accountId,
  selected,
  color = "standard",
  size = "small",
}: FavouriteActionProps) {
  const { name, displayedSelection, isMutating, mutation } = useFavouriteAction({
    keyset,
    accountId,
    selected,
  });
  return (
    <IconButton
      color={color}
      size={size}
      aria-label={copy.favourites.label(name)}
      tooltip={copy.favourites.tooltip}
      tooltipAsLabel={false}
      selected={displayedSelection}
      aria-disabled={selected === undefined || isMutating}
      icon={<MdSymbol fill={displayedSelection}>favorite</MdSymbol>}
      onClick={() => {
        if (selected !== undefined) mutation.mutate({ category: "favorites", selected });
      }}
    />
  );
}

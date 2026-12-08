import { materialShape } from "@kyralabs/m3e-shapes";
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
import { Suspense, useCallback, type ReactNode } from "react";

import {
  favouriteKeysetsAccountOptions,
  keysetSearchAccountKey,
} from "#/routes/(keysets)/search/-queries";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useSeedColor } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";
import { Toolbar } from "#/shared/components/toolbar";
import type { Keyset } from "#/shared/lib/keysets";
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
import { promiseAllKeyed } from "#/utils";

import * as copy from "./copy";

const seedColorShape = materialShape("SoftBurst");

interface DetailActionsProps {
  accountId: string;
  keysetId: string;
  seedColor: string | null;
  supabase: ReturnType<typeof createClient>;
}

interface ToggleRequest {
  category: UserKeysetCategory;
  selected: boolean;
}

interface SavedSetButtonsProps {
  selected: Array<UserKeysetCategory>;
  seedColor: string | null;
  pending?: ToggleRequest;
  disabled?: boolean;
  onToggle: (request: ToggleRequest) => void;
}

interface SavedSetsStatusProps {
  children: ReactNode;
  seedColor: string | null;
}

interface SeedColorButtonProps {
  seedColor: string | null;
  vertical?: boolean;
}

function SeedColorButton({ seedColor, vertical = false }: SeedColorButtonProps) {
  const { setSeedColor } = useSeedColor();
  return (
    <IconButton
      aria-label={copy.savedSets.seedColor}
      aria-description={seedColor ? undefined : copy.savedSets.seedColorUnavailable}
      aria-disabled={!seedColor}
      tooltip={seedColor ? copy.savedSets.seedColor : copy.savedSets.seedColorUnavailable}
      tooltipOpts={vertical ? { placement: "start" } : undefined}
      color="filled"
      shape={seedColorShape}
      icon={<MdSymbol>palette</MdSymbol>}
      onClick={() => {
        if (seedColor) setSeedColor(seedColor);
      }}
    />
  );
}

export function SavedSetButtons({
  selected,
  seedColor,
  pending,
  disabled,
  onToggle,
}: SavedSetButtonsProps) {
  const categories = [
    {
      category: "favorites",
      label: copy.savedSets.favourites,
      icon: <MdSymbol>favorite</MdSymbol>,
    },
    { category: "bought", label: copy.savedSets.bought, icon: <MdSymbol>shopping_cart</MdSymbol> },
    { category: "hidden", label: copy.savedSets.hidden, icon: <MdSymbol>visibility_off</MdSymbol> },
  ] as const;
  const actions = categories.map((item) => ({
    ...item,
    isSelected:
      pending?.category === item.category ? !pending.selected : selected.includes(item.category),
  }));

  return (
    <>
      <Toolbar
        className="keyset-detail__mobile-toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
      >
        {actions.map(({ category, label, icon, isSelected }) => (
          <IconButton
            key={category}
            aria-label={label}
            tooltip={label}
            color="tonal"
            shape="square"
            selected={isSelected}
            aria-disabled={disabled || Boolean(pending)}
            icon={icon}
            onClick={() => onToggle({ category, selected: isSelected })}
          />
        ))}
        <SeedColorButton seedColor={seedColor} />
      </Toolbar>
      <Toolbar
        className="keyset-detail__toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        orientation="vertical"
      >
        {actions.map(({ category, label, icon, isSelected }) => (
          <IconButton
            key={category}
            aria-label={label}
            tooltip={label}
            tooltipOpts={{ placement: "start" }}
            color="tonal"
            shape="square"
            selected={isSelected}
            aria-disabled={disabled || Boolean(pending)}
            icon={icon}
            onClick={() => onToggle({ category, selected: isSelected })}
          />
        ))}
        <SeedColorButton seedColor={seedColor} vertical />
      </Toolbar>
    </>
  );
}

export function SavedSetsStatus({ children, seedColor }: SavedSetsStatusProps) {
  return (
    <>
      <div className="keyset-detail__status">{children}</div>
      <Toolbar
        className="keyset-detail__toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        orientation="vertical"
      >
        <SeedColorButton seedColor={seedColor} vertical />
      </Toolbar>
      <Toolbar
        className="keyset-detail__mobile-toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
      >
        {children}
        <SeedColorButton seedColor={seedColor} />
      </Toolbar>
    </>
  );
}

export function DetailActions(props: DetailActionsProps) {
  const errorComponent = useCallback(
    (error: ErrorComponentProps) => <SavedSetsError {...error} seedColor={props.seedColor} />,
    [props.seedColor],
  );
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => JSON.stringify([props.accountId, props.keysetId])}
          errorComponent={errorComponent}
          onCatch={(error) => console.error("Could not load saved-set status.", error)}
        >
          <Suspense
            fallback={
              <SavedSetsStatus seedColor={props.seedColor}>
                <LoadingIndicator label={copy.savedSets.loading} />
              </SavedSetsStatus>
            }
          >
            <SavedSetsData key={props.accountId} {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function SavedSetsError({
  reset,
  seedColor,
}: ErrorComponentProps & Pick<DetailActionsProps, "seedColor">) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <SavedSetsStatus seedColor={seedColor}>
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
    </SavedSetsStatus>
  );
}

function SavedSetsData({ supabase, accountId, keysetId, seedColor }: DetailActionsProps) {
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
    onMutate: async ({ category }) => {
      await promiseAllKeyed({
        memberships: queryClient.cancelQueries({ queryKey: options.queryKey }),
        favourites: queryClient.cancelQueries({
          queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        }),
        savedSets: queryClient.cancelQueries({ queryKey: savedSetsAccountKey(accountId) }),
        search:
          category === "hidden"
            ? queryClient.cancelQueries({ queryKey: keysetSearchAccountKey(accountId) })
            : undefined,
      });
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
      if (category === "hidden" && !selected) {
        queryClient.setQueriesData<Array<Keyset>>(
          { queryKey: keysetSearchAccountKey(accountId) },
          (previous) => previous?.filter((keyset) => keyset.id !== keysetId),
        );
      }
      await promiseAllKeyed({
        memberships: queryClient.invalidateQueries({ queryKey: options.queryKey }),
        savedSets: queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
        favourites:
          category === "favorites"
            ? queryClient.invalidateQueries({ queryKey: favourites.queryKey })
            : undefined,
        search:
          category === "hidden"
            ? queryClient.invalidateQueries({ queryKey: keysetSearchAccountKey(accountId) })
            : undefined,
      });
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
        seedColor={seedColor}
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

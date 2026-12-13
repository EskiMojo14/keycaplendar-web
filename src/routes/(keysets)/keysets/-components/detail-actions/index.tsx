import { materialShape } from "@kyralabs/m3e-shapes";
import { useDebouncer } from "@tanstack/react-pacer";
import {
  QueryErrorResetBoundary,
  useMutation,
  useMutationState,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
  type InfiniteData,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, useCallback, type ReactNode } from "react";

import {
  exploreKeysetsAccountKey,
  type ExploreKeysetPage,
} from "#/routes/(keysets)/(explore)/-queries";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import {
  favouriteKeysetsAccountOptions,
  keysetSearchAccountKey,
} from "#/routes/(keysets)/search/-queries";
import { InternalLinkFab } from "#/shared/components/buttons/fab";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { ShareButton } from "#/shared/components/buttons/share-button";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useSeedColorTransition } from "#/shared/components/prefs/use-seed-color-transition";
import { MdSymbol } from "#/shared/components/symbol";
import { Toolbar } from "#/shared/components/toolbar";
import { showSnackbar } from "#/shared/lib/snackbar";
import {
  savedSetMembershipOptions,
  isSavedSetToggle,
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
import type { AppSupabaseClient } from "#types/supabase";

import * as copy from "./copy";

const seedColorShape = materialShape("SoftBurst");

interface PublicDetailActionsProps {
  shareUrl: string;
  seedColor: string | null;
  accentColor?: string | null;
}

interface DetailActionsProps extends PublicDetailActionsProps {
  accountId: string;
  keysetId: string;
  supabase: AppSupabaseClient;
  canEdit?: boolean;
}

interface SavedSetButtonsProps extends PublicDetailActionsProps {
  keysetId: string;
  selected: Array<UserKeysetCategory>;
  onToggle: (request: SavedSetToggle) => void;
  canEdit?: boolean;
}

interface SavedSetsStatusProps extends PublicDetailActionsProps {
  keysetId: string;
  children?: ReactNode;
  canEdit?: boolean;
}

interface PublicToolbarButtonsProps extends PublicDetailActionsProps {
  vertical?: boolean;
}

type SavedSetsErrorProps = Pick<ErrorComponentProps, "reset"> &
  Pick<DetailActionsProps, "keysetId" | "shareUrl" | "seedColor" | "accentColor" | "canEdit">;

interface EditKeysetFabProps {
  keysetId: string;
  vertical?: boolean;
}

interface SeedColorButtonProps {
  seedColor: string | null;
  accentColor?: string | null;
  vertical?: boolean;
}

interface DebouncedToggleState {
  pending?: SavedSetToggle;
}

function useSavedSetDebouncer(save: (request: SavedSetToggle) => void) {
  return useDebouncer<(request: SavedSetToggle) => void, DebouncedToggleState>(
    save,
    { wait: 400, onUnmount: (debouncer) => debouncer.flush() },
    (state) => ({ pending: state.isPending ? state.lastArgs?.[0] : undefined }),
  );
}

function SeedColorButton({ seedColor, accentColor, vertical = false }: SeedColorButtonProps) {
  const { loadingColour, applyColour } = useSeedColorTransition();
  return (
    <IconButton
      aria-label={copy.savedSets.seedColor}
      aria-description={seedColor ? undefined : copy.savedSets.seedColorUnavailable}
      aria-disabled={!seedColor}
      loading={loadingColour}
      tooltip={seedColor ? copy.savedSets.seedColor : copy.savedSets.seedColorUnavailable}
      tooltipOpts={vertical ? { placement: "start" } : undefined}
      color="filled"
      shape={seedColorShape}
      icon={<MdSymbol>palette</MdSymbol>}
      onClick={(event) => {
        if (seedColor) void applyColour(seedColor, event.currentTarget, accentColor);
      }}
    />
  );
}

function PublicToolbarButtons({
  shareUrl,
  seedColor,
  accentColor,
  vertical,
}: PublicToolbarButtonsProps) {
  return (
    <>
      <ShareButton
        url={shareUrl}
        tooltipOpts={vertical ? { placement: "start" } : undefined}
        color="standard"
        shape="round"
      />
      <SeedColorButton seedColor={seedColor} accentColor={accentColor} vertical={vertical} />
    </>
  );
}

export function PublicDetailActions(props: PublicDetailActionsProps) {
  return (
    <>
      <Toolbar
        className="keyset-detail__mobile-toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
      >
        <PublicToolbarButtons {...props} />
      </Toolbar>
      <Toolbar
        className="keyset-detail__toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        orientation="vertical"
      >
        <PublicToolbarButtons {...props} vertical />
      </Toolbar>
    </>
  );
}

function EditKeysetFab({ keysetId, vertical = false }: EditKeysetFabProps) {
  return (
    <InternalLinkFab
      to="/manage/keysets/edit/$id"
      params={{ id: keysetId }}
      aria-label={copy.editKeyset}
      color="tertiary-container"
      tooltip={copy.editKeyset}
      tooltipOpts={vertical ? { placement: "start" } : undefined}
      icon={<MdSymbol>edit</MdSymbol>}
    />
  );
}

export function SavedSetButtons({
  keysetId,
  selected,
  shareUrl,
  seedColor,
  accentColor,
  onToggle,
  canEdit,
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
    isSelected: selected.includes(item.category),
  }));

  return (
    <>
      <Toolbar
        className="keyset-detail__mobile-toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        fab={canEdit && <EditKeysetFab keysetId={keysetId} />}
      >
        {actions.map(({ category, label, icon, isSelected }) => (
          <IconButton
            key={category}
            aria-label={label}
            tooltip={label}
            color="tonal"
            shape="round"
            selected={isSelected}
            aria-disabled={false}
            icon={icon}
            onClick={() => onToggle({ category, selected: isSelected })}
          />
        ))}
        <PublicToolbarButtons shareUrl={shareUrl} seedColor={seedColor} accentColor={accentColor} />
      </Toolbar>
      <Toolbar
        className="keyset-detail__toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        orientation="vertical"
        fab={canEdit && <EditKeysetFab keysetId={keysetId} vertical />}
      >
        {actions.map(({ category, label, icon, isSelected }) => (
          <IconButton
            key={category}
            aria-label={label}
            tooltip={label}
            tooltipOpts={{ placement: "start" }}
            color="tonal"
            shape="round"
            selected={isSelected}
            aria-disabled={false}
            icon={icon}
            onClick={() => onToggle({ category, selected: isSelected })}
          />
        ))}
        <PublicToolbarButtons
          shareUrl={shareUrl}
          seedColor={seedColor}
          accentColor={accentColor}
          vertical
        />
      </Toolbar>
    </>
  );
}

export function SavedSetsStatus({
  keysetId,
  children,
  shareUrl,
  seedColor,
  accentColor,
  canEdit,
}: SavedSetsStatusProps) {
  return (
    <>
      {children != null && <div className="keyset-detail__status">{children}</div>}
      <Toolbar
        className="keyset-detail__toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        orientation="vertical"
        fab={canEdit && <EditKeysetFab keysetId={keysetId} vertical />}
      >
        <PublicToolbarButtons
          shareUrl={shareUrl}
          seedColor={seedColor}
          accentColor={accentColor}
          vertical
        />
      </Toolbar>
      <Toolbar
        className="keyset-detail__mobile-toolbar"
        aria-label={copy.savedSets.label}
        color="vibrant"
        fab={canEdit && <EditKeysetFab keysetId={keysetId} />}
      >
        {children}
        <PublicToolbarButtons shareUrl={shareUrl} seedColor={seedColor} accentColor={accentColor} />
      </Toolbar>
    </>
  );
}

export function DetailActions(props: DetailActionsProps) {
  const errorComponent = useCallback(
    (error: ErrorComponentProps) => (
      <SavedSetsError
        {...error}
        keysetId={props.keysetId}
        shareUrl={props.shareUrl}
        seedColor={props.seedColor}
        accentColor={props.accentColor}
        canEdit={props.canEdit}
      />
    ),
    [props.keysetId, props.shareUrl, props.seedColor, props.accentColor, props.canEdit],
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
              <SavedSetsStatus
                keysetId={props.keysetId}
                shareUrl={props.shareUrl}
                seedColor={props.seedColor}
                accentColor={props.accentColor}
                canEdit={props.canEdit}
              >
                <LoadingIndicator label={copy.savedSets.loading} />
              </SavedSetsStatus>
            }
          >
            <SavedSetsData key={JSON.stringify([props.accountId, props.keysetId])} {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

export function SavedSetsError({
  reset,
  keysetId,
  shareUrl,
  seedColor,
  accentColor,
  canEdit,
}: SavedSetsErrorProps) {
  const queryReset = useQueryErrorResetBoundary();
  const retry = useCallback(async () => {
    queryReset.reset();
    reset();
  }, [queryReset, reset]);
  useFetchErrorSnackbar({
    failed: true,
    errorUpdatedAt: 0,
    message: copy.savedSets.loadError,
    retryLabel: copy.savedSets.retry,
    retry,
  });
  return (
    <SavedSetsStatus
      keysetId={keysetId}
      shareUrl={shareUrl}
      seedColor={seedColor}
      accentColor={accentColor}
      canEdit={canEdit}
    />
  );
}

function SavedSetsData({
  supabase,
  accountId,
  keysetId,
  shareUrl,
  seedColor,
  accentColor,
  canEdit,
}: DetailActionsProps) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const add = useServerFn(addUserKeyset);
  const remove = useServerFn(removeUserKeyset);
  const options = savedSetMembershipOptions(supabase, accountId, keysetId);
  const memberships = useSuspenseQuery(options);
  useFetchErrorSnackbar({
    failed: memberships.isRefetchError,
    errorUpdatedAt: memberships.errorUpdatedAt,
    message: copy.savedSets.loadError,
    retryLabel: copy.savedSets.retry,
    retry: memberships.refetch,
  });
  const mutationKey = savedSetMutationKey(accountId, keysetId);
  const pending = useMutationState({
    filters: { mutationKey, exact: true, status: "pending" },
    select: (entry) => entry.state.variables,
  }).filter(isSavedSetToggle);
  const mutation = useMutation({
    mutationKey,
    scope: savedSetMutationScope(accountId, keysetId),
    mutationFn: async (request: SavedSetToggle) => {
      const { category, selected } = request;
      // Scoped mutations wait their turn; only the latest queued intent needs a request.
      const queued = queryClient.getMutationCache().findAll({
        mutationKey,
        exact: true,
        status: "pending",
      });
      const currentIndex = queued.findIndex((entry) => entry.state.variables === request);
      if (currentIndex === -1) throw new Error("Saved-set mutation is missing from the queue.");
      const superseded = queued.slice(currentIndex + 1).some((entry) => {
        const next = entry.state.variables;
        return isSavedSetToggle(next) && next.category === category;
      });
      const confirmed = queryClient.getQueryData<Array<UserKeysetCategory>>(options.queryKey);
      if (superseded || (confirmed && confirmed.includes(category) === !selected)) return false;

      const data = { keysetId, category };
      if (selected) await remove({ data });
      else await add({ data });
      return true;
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
        explore:
          category === "hidden"
            ? queryClient.cancelQueries({ queryKey: exploreKeysetsAccountKey(accountId) })
            : undefined,
      });
    },
    onSuccess: (saved, { category, selected }) => {
      if (!saved) return;
      queryClient.setQueryData<Array<UserKeysetCategory>>(options.queryKey, (previous) => {
        if (!previous) return previous;
        if (selected) return previous.filter((item) => item !== category);
        return previous.includes(category) ? previous : [...previous, category];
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
        queryClient.setQueriesData<InfiniteData<ExploreKeysetPage, number>>(
          { queryKey: keysetSearchAccountKey(accountId) },
          (previous) =>
            previous && {
              ...previous,
              pages: previous.pages.map((page) => ({
                ...page,
                entries: page.entries.filter(({ keyset }) => keyset.id !== keysetId),
              })),
            },
        );
        queryClient.setQueriesData<InfiniteData<ExploreKeysetPage, number>>(
          { queryKey: exploreKeysetsAccountKey(accountId) },
          (previous) =>
            previous && {
              ...previous,
              pages: previous.pages.map((page) => ({
                ...page,
                entries: page.entries.filter(({ keyset }) => keyset.id !== keysetId),
              })),
            },
        );
      }
    },
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey, exact: true }) !== 1) return;
      await promiseAllKeyed({
        memberships: queryClient.invalidateQueries({ queryKey: options.queryKey }),
        savedSets: queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
        favourites: queryClient.invalidateQueries({
          queryKey: favouriteKeysetsAccountOptions(accountId).queryKey,
        }),
        search: queryClient.invalidateQueries({ queryKey: keysetSearchAccountKey(accountId) }),
        explore: queryClient.invalidateQueries({ queryKey: exploreKeysetsAccountKey(accountId) }),
      });
    },
    onError: (error) => {
      console.error("Could not update saved-set status.", error);
      dispatch(showSnackbar({ message: copy.savedSets.saveError, sound: "error" }));
    },
  });

  function save(request: SavedSetToggle) {
    const confirmed = queryClient.getQueryData<Array<UserKeysetCategory>>(options.queryKey);
    const categoryPending = queryClient
      .getMutationCache()
      .findAll({ mutationKey, exact: true, status: "pending" })
      .some((entry) => {
        const variables = entry.state.variables;
        return isSavedSetToggle(variables) && variables.category === request.category;
      });
    if (!categoryPending && confirmed && confirmed.includes(request.category) === !request.selected)
      return;
    mutation.mutate(request);
  }

  const favourites = useSavedSetDebouncer(save);
  const bought = useSavedSetDebouncer(save);
  const hidden = useSavedSetDebouncer(save);
  const debouncers = { favorites: favourites, bought, hidden };
  const scheduled = [favourites.state.pending, bought.state.pending, hidden.state.pending].filter(
    (request): request is SavedSetToggle => request !== undefined,
  );
  const displayedSelection = [...pending, ...scheduled].reduce((categories, request) => {
    if (request.selected) return categories.filter((category) => category !== request.category);
    return categories.includes(request.category) ? categories : [...categories, request.category];
  }, memberships.data);

  return (
    <SavedSetButtons
      keysetId={keysetId}
      shareUrl={shareUrl}
      selected={displayedSelection}
      seedColor={seedColor}
      accentColor={accentColor}
      canEdit={canEdit}
      onToggle={(request) => debouncers[request.category].maybeExecute(request)}
    />
  );
}

import { materialShape } from "@kyralabs/m3e-shapes";
import { useDebouncer } from "@tanstack/react-pacer";
import {
  QueryErrorResetBoundary,
  useMutation,
  useMutationState,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { createContext, Suspense, use, useCallback, useState, type ReactNode } from "react";

import { exploreKeysetsAccountKey } from "#/routes/(keysets)/(explore)/-queries";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { removeFromResults } from "#/routes/(keysets)/-remove-from-results";
import { keysetSearchAccountKey } from "#/routes/(keysets)/search/-queries";
import { InternalLinkFab } from "#/shared/components/buttons/fab";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { ShareButton } from "#/shared/components/buttons/share-button";
import * as shareCopy from "#/shared/components/buttons/share-button/copy";
import { useShare } from "#/shared/components/buttons/share-button/use-share";
import { lazyDialog } from "#/shared/components/lazy-dialog";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { Menu, MenuDivider, MenuItem } from "#/shared/components/menu";
import { useSeedColorTransition } from "#/shared/components/prefs/use-seed-color-transition";
import { MdSymbol } from "#/shared/components/symbol";
import { Toolbar } from "#/shared/components/toolbar";
import { useQueryRetry } from "#/shared/hooks/use-query-retry";
import type { PublicProfile } from "#/shared/lib/auth/account";
import { collectionChoicesOptions } from "#/shared/lib/keysets/collections";
import {
  addUserKeyset,
  removeUserKeyset,
  type UserKeysetCategory,
} from "#/shared/lib/keysets/saved";
import {
  savedSetMembershipOptions,
  isSavedSetToggle,
  savedSetMutationKey,
  savedSetMutationScope,
  savedSetsAccountKey,
  type SavedSetToggle,
} from "#/shared/lib/keysets/saved-queries";
import { resetFailedQuery } from "#/shared/lib/query";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient } from "#types/supabase";

import * as copy from "./copy";

const CollectionsDialog = lazyDialog(async () => {
  const dialog = await import("../collections-dialog");
  return dialog.CollectionsDialog;
});

const seedColorShape = materialShape("SoftBurst");

interface PublicDetailActionsProps {
  shareUrl: string;
  seedColor: string | null;
  accentColor?: string | null;
  preservePrimaryChroma?: boolean;
}

interface DeletionProps {
  /** Asks to delete the keyset. Omit it for people who can't, including the set's designers. */
  onDelete?: () => void;
  deleting?: boolean;
}

interface DetailActionsProps extends PublicDetailActionsProps, DeletionProps {
  accountId: string;
  creator: PublicProfile;
  keysetId: string;
  supabase: AppSupabaseClient;
  canEdit?: boolean;
}

interface SavedSetButtonsProps extends PublicDetailActionsProps, DeletionProps {
  keysetId: string;
  selected: Array<UserKeysetCategory>;
  onToggle: (request: SavedSetToggle) => void;
  renderCollectionsButton: (options: { vertical: boolean }) => ReactNode;
  canEdit?: boolean;
}

interface SavedSetsStatusProps extends PublicDetailActionsProps, DeletionProps {
  keysetId: string;
  children?: ReactNode;
  canEdit?: boolean;
}

interface PublicToolbarButtonsProps extends PublicDetailActionsProps, DeletionProps {
  vertical?: boolean;
}

type SavedSetsErrorProps = Pick<ErrorComponentProps, "reset"> &
  Pick<
    DetailActionsProps,
    | "keysetId"
    | "shareUrl"
    | "seedColor"
    | "accentColor"
    | "preservePrimaryChroma"
    | "canEdit"
    | "onDelete"
    | "deleting"
  >;

interface EditKeysetFabProps {
  keysetId: string;
  vertical?: boolean;
}

interface SeedColorButtonProps {
  seedColor: string | null;
  accentColor?: string | null;
  preservePrimaryChroma?: boolean;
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

function SeedColorButton({
  seedColor,
  accentColor,
  preservePrimaryChroma,
  vertical = false,
}: SeedColorButtonProps) {
  const { loadingColour, applyColour } = useSeedColorTransition();
  return (
    <IconButton
      aria-description={seedColor ? undefined : copy.savedSets.seedColorUnavailable}
      aria-disabled={!seedColor}
      loading={loadingColour}
      tooltip={seedColor ? copy.savedSets.seedColor : copy.savedSets.seedColorUnavailableLabel}
      tooltipOpts={vertical ? { placement: "start" } : undefined}
      color="filled"
      shape={seedColorShape}
      icon={<MdSymbol>palette</MdSymbol>}
      onClick={(event) => {
        if (seedColor) {
          void applyColour(seedColor, event.currentTarget, { accentColor, preservePrimaryChroma });
        }
      }}
    />
  );
}

interface MoreActionsMenuProps extends Required<Pick<DeletionProps, "onDelete">> {
  shareUrl: string;
  deleting?: boolean;
}

/** Holds the actions that don't fit in an editor's toolbar on a phone. */
function MoreActionsMenu({ shareUrl, onDelete, deleting }: MoreActionsMenuProps) {
  const { nativeShare, sharing, share } = useShare(shareUrl);
  return (
    <Menu
      // oxlint-disable-next-line react/no-unstable-nested-components
      trigger={(props) => (
        <IconButton
          {...props}
          tooltip={copy.moreActions}
          color="standard"
          shape="round"
          loading={sharing || deleting}
          icon={<MdSymbol>more_vert</MdSymbol>}
        />
      )}
    >
      <MenuItem
        icon={<MdSymbol>{nativeShare ? "share" : "content_copy"}</MdSymbol>}
        onClick={() => void share()}
      >
        {nativeShare ? shareCopy.share : shareCopy.copyLink}
      </MenuItem>
      <MenuDivider />
      <MenuItem icon={<MdSymbol>delete</MdSymbol>} onClick={onDelete}>
        {copy.deleteKeyset}
      </MenuItem>
    </Menu>
  );
}

function PublicToolbarButtons({
  shareUrl,
  seedColor,
  accentColor,
  preservePrimaryChroma,
  onDelete,
  deleting,
  vertical = false,
}: PublicToolbarButtonsProps) {
  const tooltipOpts = vertical ? ({ placement: "start" } as const) : undefined;
  const hasMenu = onDelete && !vertical;
  return (
    <>
      {!hasMenu && (
        <ShareButton url={shareUrl} tooltipOpts={tooltipOpts} color="standard" shape="round" />
      )}
      <SeedColorButton
        seedColor={seedColor}
        accentColor={accentColor}
        preservePrimaryChroma={preservePrimaryChroma}
        vertical={vertical}
      />
      {hasMenu && <MoreActionsMenu shareUrl={shareUrl} onDelete={onDelete} deleting={deleting} />}
      {onDelete && vertical && (
        <IconButton
          tooltip={copy.deleteKeyset}
          tooltipOpts={tooltipOpts}
          color="standard"
          shape="round"
          aria-haspopup="dialog"
          loading={deleting}
          icon={<MdSymbol>delete</MdSymbol>}
          onClick={onDelete}
        />
      )}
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
      state={{ keysetEditorReturnTo: keysetId }}
      color="tertiary-container"
      tooltip={copy.editKeyset}
      tooltipOpts={vertical ? { placement: "start" } : undefined}
      icon={<MdSymbol>edit</MdSymbol>}
    />
  );
}

interface CollectionsButtonProps {
  /** How many of the account's collections contain the keyset. */
  count?: number;
  loading?: boolean;
  onClick: () => void;
  vertical?: boolean;
}

export function CollectionsButton({
  count = 0,
  loading,
  onClick,
  vertical = false,
}: CollectionsButtonProps) {
  const saved = count > 0;
  return (
    <IconButton
      tooltip={copy.collections}
      tooltipOpts={vertical ? { placement: "start" } : undefined}
      color={saved ? "tonal" : "standard"}
      shape="round"
      appearsSelected={saved}
      aria-description={saved ? copy.inCollections(count) : undefined}
      aria-haspopup="dialog"
      loading={loading}
      icon={<MdSymbol>{saved ? "bookmark" : "bookmark_add"}</MdSymbol>}
      onPointerEnter={CollectionsDialog.preload}
      onFocus={CollectionsDialog.preload}
      onClick={onClick}
    />
  );
}

interface CollectionsQueryProps {
  supabase: AppSupabaseClient;
  accountId: string;
  keysetId: string;
}

interface SavedCollectionsButtonProps
  extends Omit<CollectionsButtonProps, "count">, CollectionsQueryProps {
  dialogOpen: boolean;
}

/** Marks a keyset that is in a collection once that is known, and works as normal until then. */
function SavedCollectionsButton({
  supabase,
  accountId,
  keysetId,
  dialogOpen,
  loading,
  onClick,
  vertical,
}: SavedCollectionsButtonProps) {
  // Stable, so that a rerender doesn't replace the button and drop its focus.
  const errorComponent = useCallback(
    () => <CollectionsButton loading={loading} onClick={onClick} vertical={vertical} />,
    [loading, onClick, vertical],
  );
  return (
    <CatchBoundary
      // The dialog reports the failure and can retry it, so opening or closing it tries again here.
      getResetKey={() => String(dialogOpen)}
      errorComponent={errorComponent}
      onCatch={(error) => console.error("Could not load collections.", error)}
    >
      <Suspense
        fallback={<CollectionsButton loading={loading} onClick={onClick} vertical={vertical} />}
      >
        <CountedCollectionsButton
          loading={loading}
          onClick={onClick}
          vertical={vertical}
          supabase={supabase}
          accountId={accountId}
          keysetId={keysetId}
        />
      </Suspense>
    </CatchBoundary>
  );
}

function CountedCollectionsButton({
  supabase,
  accountId,
  keysetId,
  ...props
}: Omit<SavedCollectionsButtonProps, "dialogOpen">) {
  const { data } = useSuspenseQuery(collectionChoicesOptions({ supabase, accountId }, keysetId));
  return <CollectionsButton {...props} count={data.filter(({ selected }) => selected).length} />;
}

interface CollectionsRefreshErrorProps extends CollectionsQueryProps {
  dialogOpen: boolean;
}

/** Reports failed refetches once, as both toolbars have a button that reads the collections. */
function CollectionsRefreshError({ dialogOpen, ...props }: CollectionsRefreshErrorProps) {
  return (
    // The buttons log a failure to load, and the dialog reports it.
    <CatchBoundary getResetKey={() => String(dialogOpen)} errorComponent={NoContent}>
      <Suspense fallback={null}>
        <CollectionsRefreshSnackbar {...props} />
      </Suspense>
    </CatchBoundary>
  );
}

function NoContent() {
  return null;
}

function CollectionsRefreshSnackbar({ keysetId, ...account }: CollectionsQueryProps) {
  const collections = useSuspenseQuery(collectionChoicesOptions(account, keysetId));
  useFetchErrorSnackbar({
    failed: collections.isRefetchError,
    errorUpdatedAt: collections.errorUpdatedAt,
    message: copy.collectionsRefreshError,
    retryLabel: copy.savedSets.retry,
    retry: collections.refetch,
  });
  return null;
}

export function SavedSetButtons({
  keysetId,
  selected,
  shareUrl,
  seedColor,
  accentColor,
  preservePrimaryChroma,
  onToggle,
  renderCollectionsButton,
  canEdit,
  onDelete,
  deleting,
}: SavedSetButtonsProps) {
  const categories = [
    {
      category: "favorites",
      label: copy.savedSets.favourites,
      icon: <MdSymbol>favorite</MdSymbol>,
    },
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
            tooltip={label}
            color="tonal"
            shape="round"
            selected={isSelected}
            aria-disabled={false}
            icon={icon}
            onClick={() => onToggle({ category, selected: isSelected })}
          />
        ))}
        {renderCollectionsButton({ vertical: false })}
        <PublicToolbarButtons
          shareUrl={shareUrl}
          seedColor={seedColor}
          accentColor={accentColor}
          preservePrimaryChroma={preservePrimaryChroma}
          onDelete={onDelete}
          deleting={deleting}
        />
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
        {renderCollectionsButton({ vertical: true })}
        <PublicToolbarButtons
          shareUrl={shareUrl}
          seedColor={seedColor}
          accentColor={accentColor}
          preservePrimaryChroma={preservePrimaryChroma}
          onDelete={onDelete}
          deleting={deleting}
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
  preservePrimaryChroma,
  canEdit,
  onDelete,
  deleting,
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
          preservePrimaryChroma={preservePrimaryChroma}
          onDelete={onDelete}
          deleting={deleting}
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
        <PublicToolbarButtons
          shareUrl={shareUrl}
          seedColor={seedColor}
          accentColor={accentColor}
          preservePrimaryChroma={preservePrimaryChroma}
          onDelete={onDelete}
          deleting={deleting}
        />
      </Toolbar>
    </>
  );
}

const DetailActionsContext = createContext<DetailActionsProps | null>(null);

/**
 * Reads its props from context because `CatchBoundary` renders its `errorComponent` as a component,
 * so a new function for changed props would remount the toolbar and report the error again.
 */
function SavedSetsErrorFallback({ reset }: ErrorComponentProps) {
  const props = use(DetailActionsContext);
  if (!props) throw new Error("SavedSetsErrorFallback must be used within DetailActions.");
  return (
    <SavedSetsError
      reset={reset}
      keysetId={props.keysetId}
      shareUrl={props.shareUrl}
      seedColor={props.seedColor}
      accentColor={props.accentColor}
      preservePrimaryChroma={props.preservePrimaryChroma}
      canEdit={props.canEdit}
      onDelete={props.onDelete}
      deleting={props.deleting}
    />
  );
}

export function DetailActions(props: DetailActionsProps) {
  return (
    <DetailActionsContext value={props}>
      <QueryErrorResetBoundary>
        {() => (
          <CatchBoundary
            getResetKey={() => JSON.stringify([props.accountId, props.keysetId])}
            errorComponent={SavedSetsErrorFallback}
            onCatch={(error) => console.error("Could not load saved-set status.", error)}
          >
            <Suspense
              fallback={
                <SavedSetsStatus
                  keysetId={props.keysetId}
                  shareUrl={props.shareUrl}
                  seedColor={props.seedColor}
                  accentColor={props.accentColor}
                  preservePrimaryChroma={props.preservePrimaryChroma}
                  canEdit={props.canEdit}
                  onDelete={props.onDelete}
                  deleting={props.deleting}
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
    </DetailActionsContext>
  );
}

export function SavedSetsError({
  reset,
  keysetId,
  shareUrl,
  seedColor,
  accentColor,
  preservePrimaryChroma,
  canEdit,
  onDelete,
  deleting,
}: SavedSetsErrorProps) {
  const retry = useQueryRetry(reset);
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
      preservePrimaryChroma={preservePrimaryChroma}
      canEdit={canEdit}
      onDelete={onDelete}
      deleting={deleting}
    />
  );
}

/** Only a toggle that is still the latest, and that changes something, sends a request. */
type SavedSetOutcome = "superseded" | "unchanged" | "saved";

function SavedSetsData({
  supabase,
  accountId,
  creator,
  keysetId,
  shareUrl,
  seedColor,
  accentColor,
  preservePrimaryChroma,
  canEdit,
  onDelete,
  deleting,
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
    mutationFn: async (request: SavedSetToggle): Promise<SavedSetOutcome> => {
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
      if (superseded) return "superseded";
      if (confirmed && confirmed.includes(category) === !selected) return "unchanged";

      const data = { keysetId, category };
      if (selected) await remove({ data });
      else await add({ data });
      return "saved";
    },
    onMutate: async ({ category }) => {
      await promiseAllKeyed({
        memberships: queryClient.cancelQueries({ queryKey: options.queryKey }),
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
    onSuccess: (outcome, { category, selected }) => {
      if (outcome !== "saved") return;
      queryClient.setQueryData<Array<UserKeysetCategory>>(options.queryKey, (previous) => {
        if (!previous) return previous;
        if (selected) return previous.filter((item) => item !== category);
        return previous.includes(category) ? previous : [...previous, category];
      });
      if (category === "hidden" && !selected) {
        removeFromResults(queryClient, keysetSearchAccountKey(accountId), keysetId);
        removeFromResults(queryClient, exploreKeysetsAccountKey(accountId), keysetId);
      }
    },
    onSettled: async () => {
      if (queryClient.isMutating({ mutationKey, exact: true }) !== 1) return;
      await promiseAllKeyed({
        memberships: queryClient.invalidateQueries({ queryKey: options.queryKey }),
        savedSets: queryClient.invalidateQueries({ queryKey: savedSetsAccountKey(accountId) }),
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

  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  function openCollections() {
    const { queryKey } = collectionChoicesOptions({ supabase, accountId }, keysetId);
    // Otherwise the dialog would open on the button's failure instead of loading.
    resetFailedQuery(queryClient, queryKey);
    setCollectionsOpen(true);
  }
  const favourites = useSavedSetDebouncer(save);
  const hidden = useSavedSetDebouncer(save);
  const debouncers = { favorites: favourites, hidden };
  const scheduled = [favourites.state.pending, hidden.state.pending].filter(
    (request): request is SavedSetToggle => request !== undefined,
  );
  const displayedSelection = [...pending, ...scheduled].reduce((categories, request) => {
    if (request.selected) return categories.filter((category) => category !== request.category);
    return categories.includes(request.category) ? categories : [...categories, request.category];
  }, memberships.data);

  return (
    <>
      <SavedSetButtons
        keysetId={keysetId}
        shareUrl={shareUrl}
        selected={displayedSelection}
        seedColor={seedColor}
        accentColor={accentColor}
        preservePrimaryChroma={preservePrimaryChroma}
        canEdit={canEdit}
        onDelete={onDelete}
        deleting={deleting}
        onToggle={(request) => debouncers[request.category].maybeExecute(request)}
        renderCollectionsButton={({ vertical }) => (
          <SavedCollectionsButton
            supabase={supabase}
            accountId={accountId}
            keysetId={keysetId}
            dialogOpen={collectionsOpen}
            loading={collectionsLoading}
            onClick={openCollections}
            vertical={vertical}
          />
        )}
      />
      <CollectionsRefreshError
        supabase={supabase}
        accountId={accountId}
        keysetId={keysetId}
        dialogOpen={collectionsOpen}
      />
      <CollectionsDialog
        open={collectionsOpen}
        onClose={() => setCollectionsOpen(false)}
        onLoadingChange={setCollectionsLoading}
        supabase={supabase}
        accountId={accountId}
        creator={creator}
        keysetId={keysetId}
      />
    </>
  );
}

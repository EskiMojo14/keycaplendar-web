import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { CollectionCreator } from "#/routes/(keysets)/-components/collection-creator";
import * as creatorCopy from "#/routes/(keysets)/-components/collection-creator/copy";
import { useCollectionSharedSnackbar } from "#/routes/(keysets)/-components/collection-form/use-shared-snackbar";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { publicProfile } from "#/shared/lib/auth/account";
import {
  collectionsOptions,
  deleteCollection,
  setCollectionSharing,
  type Collection,
} from "#/shared/lib/keysets/collections";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

import { CreateCollectionFab } from "./-components/create-fab";
import { CollectionDialog } from "./-components/form";
import { CollectionList } from "./-components/list";
import * as copy from "./-copy";

import creatorStyles from "#/routes/(keysets)/-components/collection-creator/index.css?url";
import collectionFormStyles from "#/routes/(keysets)/-components/collection-form/index.css?url";

export const Route = createFileRoute("/_signed-in/my-sets/_tabs/collections/")({
  loader: async ({ context: { supabase, queryClient, account } }) => {
    await queryClient.query({
      ...collectionsOptions({ supabase, accountId: account.id }),
      staleTime: "static",
    });
  },
  head: () => {
    const { meta, links } = pageMetadata({
      ...copy.metadata,
      canonicalPath: "/my-sets/collections",
      noIndex: true,
    });
    return {
      meta,
      links: [
        ...links,
        { rel: "stylesheet", href: collectionFormStyles },
        { rel: "stylesheet", href: creatorStyles },
      ],
    };
  },
  staticData: { fab: <CreateCollectionFab /> },
  component: CollectionsPage,
});

// oxlint-disable-next-line react/only-export-components
function CollectionsPage() {
  const { supabase, account } = Route.useRouteContext();
  const creator = publicProfile(account);
  const owner = { supabase, accountId: account.id };
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const { showShared, dismissShared } = useCollectionSharedSnackbar();
  const collections = useSuspenseQuery(collectionsOptions(owner));
  useFetchErrorSnackbar({
    failed: collections.isRefetchError,
    errorUpdatedAt: collections.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: collections.refetch,
  });

  const [nameNoticeId, setNameNoticeId] = useState<string>();
  const hasName = creator.name !== null;
  // Remove the notice once it is replaced, they have a name, or they leave the page.
  useEffect(() => {
    if (!nameNoticeId || hasName) return undefined;
    return () => {
      dispatch(snackbarDismissed(nameNoticeId));
    };
  }, [dispatch, nameNoticeId, hasName]);

  function reportError(message: string, error: unknown) {
    console.error(message, error);
    dispatch(showSnackbar({ message, showCloseButton: true, sound: "error" }));
  }

  const deletionOptions = deleteCollection(owner);
  const deletion = useMutation({
    ...deletionOptions,
    onSuccess: (...args) => {
      const [, { id }] = args;
      dismissShared(id);
      return deletionOptions.onSuccess?.(...args);
    },
    onError: (error, { name }) => reportError(copy.deletion.error(name), error),
  });
  const sharingOptions = setCollectionSharing(owner);
  const sharing = useMutation({
    ...sharingOptions,
    onSuccess: (...args) => {
      const [, { id, shared }] = args;
      if (!shared) dismissShared(id);
      return sharingOptions.onSuccess?.(...args);
    },
    onError: (error, { name, shared }) =>
      reportError(shared ? copy.sharing.startError(name) : copy.sharing.stopError(name), error),
  });

  async function share({ id, name }: Collection) {
    if (creator.name === null) {
      setNameNoticeId(
        dispatch(
          showSnackbar({
            message: copy.sharing.nameNeeded,
            action: {
              label: copy.sharing.editProfile,
              onClick: () => dispatch(modalOpened("accountProfile")),
            },
          }),
        ),
      );
      return;
    }
    const confirmed = await confirm({
      heroIcon: <MdSymbol>link</MdSymbol>,
      title: copy.sharing.startTitle(name),
      description: creatorCopy.warning,
      content: <CollectionCreator creator={creator} preview />,
      confirmLabel: copy.actions.share,
    });
    if (!confirmed) return;
    // Failures are reported by the mutation.
    const shareToken = await sharing.mutateAsync({ id, name, shared: true }).catch(() => null);
    if (shareToken !== null) showShared({ id, name, shareToken });
  }

  async function stopSharing({ id, name }: Collection) {
    const confirmed = await confirm({
      heroIcon: <MdSymbol>link_off</MdSymbol>,
      title: copy.sharing.stopTitle(name),
      description: copy.sharing.stopDescription,
      confirmLabel: copy.actions.stopSharing,
      destructive: true,
    });
    if (confirmed) sharing.mutate({ id, name, shared: false });
  }

  async function remove({ id, name, shareToken }: Collection) {
    const confirmed = await confirm({
      heroIcon: <MdSymbol>delete</MdSymbol>,
      title: copy.deletion.title(name),
      description:
        shareToken === null ? copy.deletion.description : copy.deletion.sharedDescription,
      confirmLabel: copy.actions.delete,
      destructive: true,
    });
    if (confirmed) deletion.mutate({ id, name });
  }

  return (
    <>
      <CollectionList
        collections={collections.data}
        onCreate={() => dispatch(modalOpened("collection"))}
        onEdit={({ id, name, icon }) => dispatch(modalOpened("collection", { id, name, icon }))}
        onShare={(collection) => void share(collection)}
        onStopSharing={(collection) => void stopSharing(collection)}
        onDelete={(collection) => void remove(collection)}
      />
      <CollectionDialog {...owner} creator={creator} />
    </>
  );
}

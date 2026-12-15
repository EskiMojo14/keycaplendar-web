import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { DataNoResults } from "#/routes/_signed-in/manage/data/-components/no-results";
import { DataPagination } from "#/routes/_signed-in/manage/data/-components/pagination";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import {
  filterData,
  useDataSearch,
} from "#/routes/_signed-in/manage/data/-components/search/query";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import {
  CreateDesignerFab,
  DesignerDialogs,
} from "#/routes/_signed-in/manage/data/designers/-components/form";
import { DesignerList } from "#/routes/_signed-in/manage/data/designers/-components/list";
import { deleteDesigner, getAllDesigners } from "#/routes/_signed-in/manage/data/designers/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalClosed, modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/designers/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/designers/" label={dataCopy.searchLabels.designers} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateDesignerFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllDesigners(supabase), staleTime: "static" });
  },
  onLeave: ({ context }) => context.store.dispatch(modalClosed("designer")),
  head: () => {
    const metadata = pageMetadata({
      title: copy.title,
      description: copy.description,
      noIndex: true,
    });
    return { ...metadata, links: [...metadata.links, { rel: "stylesheet", href: styles }] };
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();
  const designers = useSuspenseQuery(getAllDesigners(supabase));
  const search = useDataSearch();
  const matchingDesigners = filterData(designers.data, search, (designer) => designer.username);
  useFetchErrorSnackbar({
    failed: designers.isRefetchError,
    errorUpdatedAt: designers.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: designers.refetch,
  });
  const confirm = useConfirm();
  const deletion = useMutation({
    ...deleteDesigner(supabase),
    onError: (error, name) => {
      console.error("Could not delete designer", error);
      dispatch(
        showSnackbar({ message: copy.deleteError(name), showCloseButton: true, sound: "error" }),
      );
    },
  });
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {designers.data.length > 0 && matchingDesigners.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matchingDesigners}>
          {(visibleDesigners) => (
            <DesignerList
              designers={visibleDesigners}
              onCreate={() => dispatch(modalOpened("designer"))}
              onEdit={(username) => dispatch(modalOpened("designer", { username }))}
              onDelete={(username) =>
                confirm({
                  heroIcon: <MdSymbol>delete</MdSymbol>,
                  title: copy.deleteLabel(username),
                  description: copy.deleteConfirmation(username),
                  confirmLabel: copy.deleteAction,
                  destructive: true,
                }).then((confirmed) => confirmed && deletion.mutate(username))
              }
            />
          )}
        </DataPagination>
      )}
      <DesignerDialogs />
    </>
  );
}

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
  CreateManufacturerFab,
  ManufacturerDialogs,
} from "#/routes/_signed-in/manage/data/manufacturers/-components/form";
import { ManufacturerList } from "#/routes/_signed-in/manage/data/manufacturers/-components/list";
import {
  deleteManufacturer,
  getAllManufacturers,
} from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalClosed, modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/manufacturers/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar
          from="/manage/data/manufacturers/"
          label={dataCopy.searchLabels.manufacturers}
        />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateManufacturerFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllManufacturers(supabase), staleTime: "static" });
  },
  onLeave: ({ context }) => context.store.dispatch(modalClosed("manufacturer")),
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
  const manufacturers = useSuspenseQuery(getAllManufacturers(supabase));
  const search = useDataSearch();
  const matchingManufacturers = filterData(
    manufacturers.data,
    search,
    (manufacturer) => manufacturer.name,
  );
  useFetchErrorSnackbar({
    failed: manufacturers.isRefetchError,
    errorUpdatedAt: manufacturers.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: manufacturers.refetch,
  });
  const confirm = useConfirm();
  const deletion = useMutation({
    ...deleteManufacturer(supabase),
    onError: (error, name) => {
      console.error("Could not delete manufacturer", error);
      dispatch(
        showSnackbar({ message: copy.deleteError(name), showCloseButton: true, sound: "error" }),
      );
    },
  });
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {manufacturers.data.length > 0 && matchingManufacturers.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matchingManufacturers}>
          {(visibleManufacturers) => (
            <ManufacturerList
              manufacturers={visibleManufacturers}
              onCreate={() => dispatch(modalOpened("manufacturer"))}
              onEdit={(name) => dispatch(modalOpened("manufacturer", { name }))}
              onDelete={(name) =>
                confirm({
                  heroIcon: <MdSymbol>delete</MdSymbol>,
                  title: copy.deleteLabel(name),
                  description: copy.deleteConfirmation(name),
                  confirmLabel: copy.deleteAction,
                  destructive: true,
                }).then((confirmed) => confirmed && deletion.mutate(name))
              }
            />
          )}
        </DataPagination>
      )}
      <ManufacturerDialogs />
    </>
  );
}

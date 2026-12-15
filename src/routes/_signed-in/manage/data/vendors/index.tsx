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
  CreateVendorFab,
  VendorDialogs,
} from "#/routes/_signed-in/manage/data/vendors/-components/form";
import { VendorList } from "#/routes/_signed-in/manage/data/vendors/-components/list";
import { deleteVendor, getAllVendors } from "#/routes/_signed-in/manage/data/vendors/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalClosed, modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/vendors/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/vendors/" label={dataCopy.searchLabels.vendors} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateVendorFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllVendors(supabase), staleTime: "static" });
  },
  onLeave: ({ context }) => context.store.dispatch(modalClosed("vendor")),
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
  const vendors = useSuspenseQuery(getAllVendors(supabase));
  const search = useDataSearch();
  const matchingVendors = filterData(vendors.data, search, (vendor) => vendor.name);
  useFetchErrorSnackbar({
    failed: vendors.isRefetchError,
    errorUpdatedAt: vendors.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: vendors.refetch,
  });
  const confirm = useConfirm();
  const deletion = useMutation({
    ...deleteVendor(supabase),
    onError: (error, name) => {
      console.error("Could not delete vendor", error);
      dispatch(
        showSnackbar({ message: copy.deleteError(name), showCloseButton: true, sound: "error" }),
      );
    },
  });
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {vendors.data.length > 0 && matchingVendors.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matchingVendors}>
          {(visibleVendors) => (
            <VendorList
              vendors={visibleVendors}
              onCreate={() => dispatch(modalOpened("vendor"))}
              onEdit={(name) => dispatch(modalOpened("vendor", { name }))}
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
      <VendorDialogs />
    </>
  );
}

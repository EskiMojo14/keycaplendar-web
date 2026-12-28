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
import { CreateRegionFab } from "#/routes/_signed-in/manage/data/regions/-components/create-fab";
import { RegionDialogs } from "#/routes/_signed-in/manage/data/regions/-components/form";
import { RegionList } from "#/routes/_signed-in/manage/data/regions/-components/list";
import { deleteRegion, getAllRegions } from "#/routes/_signed-in/manage/data/regions/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/regions/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/regions/" label={dataCopy.searchLabels.regions} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateRegionFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllRegions(supabase), staleTime: "static" });
  },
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
  const regions = useSuspenseQuery(getAllRegions(supabase));
  const search = useDataSearch();
  const matchingRegions = filterData(regions.data, search, (region) => region.name);
  useFetchErrorSnackbar({
    failed: regions.isRefetchError,
    errorUpdatedAt: regions.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: regions.refetch,
  });
  const confirm = useConfirm();
  const deletion = useMutation({
    ...deleteRegion(supabase),
    onError: (error, name) => {
      console.error("Could not delete region", error);
      dispatch(
        showSnackbar({ message: copy.deleteError(name), showCloseButton: true, sound: "error" }),
      );
    },
  });
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {regions.data.length > 0 && matchingRegions.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matchingRegions}>
          {(visibleRegions) => (
            <RegionList
              regions={visibleRegions}
              onCreate={() => dispatch(modalOpened("region"))}
              onEdit={(name) => dispatch(modalOpened("region", { name }))}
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
      <RegionDialogs />
    </>
  );
}

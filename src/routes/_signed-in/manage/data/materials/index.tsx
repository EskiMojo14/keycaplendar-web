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
  CreateMaterialFab,
  MaterialDialogs,
} from "#/routes/_signed-in/manage/data/materials/-components/form";
import { MaterialList } from "#/routes/_signed-in/manage/data/materials/-components/list";
import { deleteMaterial, getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalClosed, modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/materials/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/materials/" label={dataCopy.searchLabels.materials} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateMaterialFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllMaterials(supabase), staleTime: "static" });
  },
  onLeave: ({ context }) => context.store.dispatch(modalClosed("material")),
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
  const materials = useSuspenseQuery(getAllMaterials(supabase));
  const search = useDataSearch();
  const matchingMaterials = filterData(materials.data, search, (material) => material.name);
  useFetchErrorSnackbar({
    failed: materials.isRefetchError,
    errorUpdatedAt: materials.errorUpdatedAt,
    message: copy.refreshError,
    retryLabel: copy.retry,
    retry: materials.refetch,
  });
  const confirm = useConfirm();
  const deletion = useMutation({
    ...deleteMaterial(supabase),
    onError: (error, name) => {
      console.error("Could not delete material", error);
      dispatch(
        showSnackbar({ message: copy.deleteError(name), showCloseButton: true, sound: "error" }),
      );
    },
  });
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {materials.data.length > 0 && matchingMaterials.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matchingMaterials}>
          {(visibleMaterials) => (
            <MaterialList
              materials={visibleMaterials}
              onCreate={() => dispatch(modalOpened("material"))}
              onEdit={(name) => dispatch(modalOpened("material", { name }))}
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
      <MaterialDialogs />
    </>
  );
}

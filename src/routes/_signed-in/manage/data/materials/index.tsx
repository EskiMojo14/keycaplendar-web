import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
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
import { modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/materials/")({
  staticData: {
    appBar: { title: copy.title, navigation: <ManageBack /> },
    fab: <CreateMaterialFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllMaterials(supabase), staleTime: "static" });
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
  const materials = useSuspenseQuery(getAllMaterials(supabase));
  useFetchErrorSnackbar(
    materials.isRefetchError,
    materials.errorUpdatedAt,
    copy.refreshError,
    copy.retry,
    materials.refetch,
  );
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
      <MaterialList
        materials={materials.data}
        onCreate={() => dispatch(modalOpened("createMaterial"))}
        onEdit={(name) => dispatch(modalOpened("updateMaterial", { name }))}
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
      <MaterialDialogs />
    </>
  );
}

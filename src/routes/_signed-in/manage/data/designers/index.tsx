import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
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
import { modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/designers/")({
  staticData: {
    appBar: { title: copy.title, navigation: <ManageBack /> },
    fab: <CreateDesignerFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllDesigners(supabase), staleTime: "static" });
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
  const designers = useSuspenseQuery(getAllDesigners(supabase));
  useFetchErrorSnackbar(
    designers.isRefetchError,
    designers.errorUpdatedAt,
    copy.refreshError,
    copy.retry,
    designers.refetch,
  );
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
      <DesignerList
        designers={designers.data}
        onCreate={() => dispatch(modalOpened("createDesigner"))}
        onEdit={(username) => dispatch(modalOpened("updateDesigner", { username }))}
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
      <DesignerDialogs />
    </>
  );
}

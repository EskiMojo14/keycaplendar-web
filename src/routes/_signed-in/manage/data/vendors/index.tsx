import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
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
import { modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/vendors/")({
  staticData: {
    appBar: { title: copy.title, navigation: <ManageBack /> },
    fab: <CreateVendorFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllVendors(supabase), staleTime: "static" });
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
  const vendors = useSuspenseQuery(getAllVendors(supabase));
  useFetchErrorSnackbar(
    vendors.isRefetchError,
    vendors.errorUpdatedAt,
    copy.refreshError,
    copy.retry,
    vendors.refetch,
  );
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
      <VendorList
        vendors={vendors.data}
        onCreate={() => dispatch(modalOpened("createVendor"))}
        onEdit={(name) => dispatch(modalOpened("updateVendor", { name }))}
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
      <VendorDialogs />
    </>
  );
}

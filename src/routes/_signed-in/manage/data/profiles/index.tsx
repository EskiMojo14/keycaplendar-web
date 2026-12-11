import { useSuspenseQuery, useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import {
  CreateProfileFab,
  ProfileDialogs,
} from "#/routes/_signed-in/manage/data/profiles/-components/form";
import { ProfileList } from "#/routes/_signed-in/manage/data/profiles/-components/list";
import {
  getAllProfiles,
  profileSelectors,
  deleteProfile,
} from "#/routes/_signed-in/manage/data/profiles/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/profiles/")({
  staticData: {
    appBar: {
      title: copy.title,
      navigation: <ManageBack />,
    },
    fab: <CreateProfileFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    await queryClient.query({ ...getAllProfiles(supabase), staleTime: "static" });
  },
  head: () => {
    const metadata = pageMetadata({
      title: copy.title,
      description: copy.description,
      noIndex: true,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: styles }],
    };
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { supabase } = Route.useRouteContext();
  const dispatch = useAppDispatch();
  const profiles = useSuspenseQuery({
    ...getAllProfiles(supabase),
    select: profileSelectors.selectAll,
  });
  useFetchErrorSnackbar(
    profiles.isRefetchError,
    profiles.errorUpdatedAt,
    copy.list.refreshError,
    copy.list.retry,
    profiles.refetch,
  );
  const confirm = useConfirm();
  const deleteMutation = useMutation({
    ...deleteProfile(supabase),
    onError: (error, name) => {
      console.error("Could not delete profile", error);
      dispatch(
        showSnackbar({
          message: copy.deleteProfile.error(name),
          showCloseButton: true,
          sound: "error",
        }),
      );
    },
  });
  return (
    <>
      <ProfileList
        profiles={profiles.data}
        onCreate={() => dispatch(modalOpened("createProfile"))}
        onEdit={(name) => dispatch(modalOpened("updateProfile", { name }))}
        onDelete={(name) =>
          confirm({
            heroIcon: <MdSymbol>delete</MdSymbol>,
            title: copy.deleteProfile.confirm.title(name),
            description: copy.deleteProfile.confirm.message(name),
            confirmLabel: copy.deleteProfile.confirm.confirm,
            destructive: true,
          }).then((confirmed) => confirmed && deleteMutation.mutate(name))
        }
      />
      <ProfileDialogs />
    </>
  );
}

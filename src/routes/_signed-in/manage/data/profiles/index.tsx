import { useSuspenseQuery, useMutation } from "@tanstack/react-query";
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
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { CreateProfileFab } from "#/routes/_signed-in/manage/data/profiles/-components/create-fab";
import { ProfileDialogs } from "#/routes/_signed-in/manage/data/profiles/-components/form";
import { ProfileList } from "#/routes/_signed-in/manage/data/profiles/-components/list";
import {
  getAllProfiles,
  profileSelectors,
  deleteProfile,
} from "#/routes/_signed-in/manage/data/profiles/-query";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";
import { preloadQuery } from "#/shared/lib/query";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/profiles/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/profiles/" label={dataCopy.searchLabels.profiles} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateProfileFab />,
  },
  loader: async ({ context: { supabase, queryClient } }) => {
    // The create and edit forms need these, so the list doesn't wait for them.
    preloadQuery(queryClient, getAllManufacturers(supabase));
    preloadQuery(queryClient, getAllMaterials(supabase));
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
  const search = useDataSearch();
  const matchingProfiles = filterData(profiles.data, search, (profile) => profile.name);
  useFetchErrorSnackbar({
    failed: profiles.isRefetchError,
    errorUpdatedAt: profiles.errorUpdatedAt,
    message: copy.list.refreshError,
    retryLabel: copy.list.retry,
    retry: profiles.refetch,
  });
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
      <h1 className="data-management-title">{copy.title}</h1>
      {profiles.data.length > 0 && matchingProfiles.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matchingProfiles}>
          {(visibleProfiles) => (
            <ProfileList
              profiles={visibleProfiles}
              onCreate={() => dispatch(modalOpened("profile"))}
              onEdit={(name) => dispatch(modalOpened("profile", { name }))}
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
          )}
        </DataPagination>
      )}
      <ProfileDialogs />
    </>
  );
}

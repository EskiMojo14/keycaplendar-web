import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { DataPage } from "#/routes/_signed-in/manage/data/-components/page";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { getAllManufacturers } from "#/routes/_signed-in/manage/data/manufacturers/-query";
import { getAllMaterials } from "#/routes/_signed-in/manage/data/materials/-query";
import { ProfileDialogs } from "#/routes/_signed-in/manage/data/profiles/-components/form";
import { ProfileList } from "#/routes/_signed-in/manage/data/profiles/-components/list";
import {
  getAllProfiles,
  profileSelectors,
  deleteProfile,
} from "#/routes/_signed-in/manage/data/profiles/-query";
import { pageMetadata } from "#/shared/lib/metadata";
import { preloadQuery } from "#/shared/lib/query";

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
    fab: <CreateDataFab modal="profile" label={copy.create} />,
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
  const profiles = useSuspenseQuery({
    ...getAllProfiles(supabase),
    select: profileSelectors.selectAll,
  });
  return (
    <>
      <DataPage
        modal="profile"
        query={profiles}
        getName={(profile) => profile.name}
        deletion={deleteProfile(supabase)}
        copy={copy}
      >
        {(visibleProfiles, actions) => <ProfileList profiles={visibleProfiles} {...actions} />}
      </DataPage>
      <ProfileDialogs />
    </>
  );
}

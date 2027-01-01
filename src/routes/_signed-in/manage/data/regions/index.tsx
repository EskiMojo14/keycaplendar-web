import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { DataPage } from "#/routes/_signed-in/manage/data/-components/page";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { RegionDialogs } from "#/routes/_signed-in/manage/data/regions/-components/form";
import { RegionList } from "#/routes/_signed-in/manage/data/regions/-components/list";
import { deleteRegion, getAllRegions } from "#/routes/_signed-in/manage/data/regions/-query";
import { pageMetadata } from "#/shared/lib/metadata";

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
    fab: <CreateDataFab modal="region" label={copy.create} />,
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
  const regions = useSuspenseQuery(getAllRegions(supabase));
  return (
    <>
      <DataPage
        modal="region"
        query={regions}
        getName={(region) => region.name}
        deletion={deleteRegion(supabase)}
        copy={copy}
      >
        {(visibleRegions, actions) => <RegionList regions={visibleRegions} {...actions} />}
      </DataPage>
      <RegionDialogs />
    </>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back";
import { CreateDataFab } from "#/routes/_signed-in/manage/data/-components/create-fab";
import { DataPage } from "#/routes/_signed-in/manage/data/-components/page";
import { DataSearchAppBar } from "#/routes/_signed-in/manage/data/-components/search";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { DesignerDialogs } from "#/routes/_signed-in/manage/data/designers/-components/form";
import { DesignerList } from "#/routes/_signed-in/manage/data/designers/-components/list";
import { deleteDesigner, getAllDesigners } from "#/routes/_signed-in/manage/data/designers/-query";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

import styles from "#/routes/_signed-in/manage/data/-styles.css?url";

export const Route = createFileRoute("/_signed-in/manage/data/designers/")({
  staticData: {
    appBar: {
      search: (
        <DataSearchAppBar from="/manage/data/designers/" label={dataCopy.searchLabels.designers} />
      ),
      navigation: <ManageBack />,
    },
    fab: <CreateDataFab modal="designer" label={copy.create} />,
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
  const designers = useSuspenseQuery(getAllDesigners(supabase));
  return (
    <>
      <DataPage
        modal="designer"
        query={designers}
        getName={(designer) => designer.username}
        deletion={deleteDesigner(supabase)}
        copy={copy}
      >
        {(visibleDesigners, actions) => <DesignerList designers={visibleDesigners} {...actions} />}
      </DataPage>
      <DesignerDialogs />
    </>
  );
}
